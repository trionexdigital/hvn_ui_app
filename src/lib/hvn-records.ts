import { ApiError, request, sessionExpired } from './api';
import { deserialize } from './record-date';
export { Timestamp } from './record-date';

export type DocumentData = Record<string, any>;
export type Unsubscribe = () => void;
type Ref = { resource: string; id: string };
type Collection = { resource: string; path: string };
type Filter = { field: string; op: '==' | 'array-contains'; value: string };
type Query = { base: Collection; filters: Filter[] };
type Versioned = { id: string; revision: string; data: DocumentData };
export type ActivityAudit = { data: DocumentData; onSuccess: () => void };

type Change = Ref & { mode: 'set' | 'update' | 'merge' | 'delete'; data?: DocumentData };
type Precondition = Ref & { revision: string };
type Listener = { query: Query; next: (value: QuerySnapshot<DocumentData>) => void; error: (error: Error) => void };

export const recordsClient = {};
export type RecordsClient = typeof recordsClient;

export class QueryDocumentSnapshot<T = DocumentData> {
    readonly id: string;
    readonly revision: string;
    constructor(readonly ref: Ref, private readonly record: Versioned | null) {
        this.id = ref.id;
        this.revision = record?.revision ?? '0';
    }
    exists() { return this.record !== null; }
    data(): T { return deserialize(this.record?.data); }
}

export type QuerySnapshot<T> = { docs: QueryDocumentSnapshot<T>[] };

export function collection(_client: RecordsClient, resource: string): Collection { return { resource, path: resource }; }
export function query(base: Collection, ...filters: Filter[]): Query { return { base, filters }; }
export function where(field: string, op: Filter['op'], value: string): Filter { return { field, op, value }; }

export function doc(base: Collection, id?: string): Ref;
export function doc(client: RecordsClient, resource: string, id: string): Ref;
export function doc(base: RecordsClient | Collection, resourceOrId?: string, id?: string): Ref {
    if (id !== undefined) return { resource: resourceOrId!, id };
    return { resource: (base as Collection).resource, id: resourceOrId ?? crypto.randomUUID() };
}

export const serverTimestamp = () => ({ $op: 'now' });
export const deleteField = () => ({ $op: 'delete' });
export const arrayUnion = (...values: unknown[]) => ({ $op: 'union', values });

const listeners = new Set<Listener>();
const revisions = new Map<string, string>();
const dirty = new Set<string>();
let source: EventSource | undefined;
let sourceCleanup: (() => void) | undefined;
let pending = false;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;
let generation = 0;

async function refresh() {
    if (pending || !dirty.size) return;
    const activeGeneration = generation;
    const wanted = [...dirty];
    dirty.clear();
    pending = true;
    try {
        const result = await request<{ records: Record<string, Versioned[]>; revisions: Record<string, string> }>(
            '/api/hvn/snapshot?resources=' + encodeURIComponent(wanted.join(',')));
        if (activeGeneration !== generation) return;
        for (const listener of listeners) {
            const resource = listener.query.base.resource;
            const records = result.records[resource];
            if (!records) continue;
            // The server applies access filters. Retain any narrower view requested by callers.
            const rows = records.filter(record => listener.query.filters.every(filter => {
                const value = filter.field.split('.').reduce<any>((object, key) => object?.[key], record.data);
                return filter.op === 'array-contains' ? Array.isArray(value) && value.includes(filter.value) : value === filter.value;
            }));
            listener.next({ docs: rows.map(row => new QueryDocumentSnapshot({ resource, id: row.id }, row)) });
        }
        for (const name of wanted) revisions.set(name, result.revisions[name]);
    } catch (error) {
        if (activeGeneration !== generation) return;
        for (const listener of listeners) if (wanted.includes(listener.query.base.resource)) listener.error(error as Error);
        if (!(error instanceof ApiError && error.status === 401)) {
            wanted.forEach(name => dirty.add(name));
            refreshTimer = setTimeout(() => { refreshTimer = undefined; void refresh(); }, 2000);
        }
    } finally {
        pending = false;
        if (!refreshTimer && dirty.size) queueMicrotask(() => { void refresh(); });
    }
}

function invalidate(resources: Iterable<string>) {
    for (const name of resources) if ([...listeners].some(item => item.query.base.resource === name)) dirty.add(name);
    if (!refreshTimer) queueMicrotask(() => { void refresh(); });
}

function openEvents() {
    if (source) return;
    source = new EventSource('/api/hvn/events');
    const connected = () => invalidate([...listeners].map(item => item.query.base.resource));
    source.addEventListener('open', connected);
    source.addEventListener('change', (event: MessageEvent<string>) => {
        const version = JSON.parse(event.data) as Record<string, string>;
        const resources = [...listeners].map(item => item.query.base.resource);
        invalidate(resources.filter(name => revisions.get(name) !== version[name]));
    });
    source.addEventListener('expired', sessionExpired);
    let fallback: ReturnType<typeof setInterval> | undefined;
    source.addEventListener('error', () => {
        if (!fallback) fallback = setInterval(connected, 5000);
    });
    source.addEventListener('open', () => {
        clearInterval(fallback);
        fallback = undefined;
    });
    sourceCleanup = () => { clearInterval(fallback); source?.close(); source = undefined; };
}

export function onSnapshot(selected: Query, next: Listener['next'], error: Listener['error']): Unsubscribe {
    const listener = { query: selected, next, error };
    listeners.add(listener);
    invalidate([selected.base.resource]);
    openEvents();
    return () => {
        listeners.delete(listener);
        if (!listeners.size) {
            generation++;
            sourceCleanup?.();
            dirty.clear();
            revisions.clear();
            clearTimeout(refreshTimer);
            refreshTimer = undefined;
        }
    };
}

type ReadRequest = { ref: Ref; resolve: (value: QueryDocumentSnapshot) => void; reject: (error: unknown) => void };
let reads: ReadRequest[] = [];

export function getDoc(ref: Ref) {
    return new Promise<QueryDocumentSnapshot>((resolve, reject) => {
        reads.push({ ref, resolve, reject });
        if (reads.length !== 1) return;
        queueMicrotask(() => {
            const pending = reads;
            reads = [];
            for (let offset = 0; offset < pending.length; offset += 80) {
                const batch = pending.slice(offset, offset + 80);
                void request<{ records: (Versioned | null)[] }>('/api/hvn/read', batch.map(item => item.ref))
                    .then(result => batch.forEach((item, index) => item.resolve(new QueryDocumentSnapshot(item.ref, result.records[index]))),
                        error => batch.forEach(item => item.reject(error)));
            }
        });
    });
}

async function commit(ops: Change[], reads: Precondition[] = [], audit?: ActivityAudit) {
    if (ops.length === 0) return;
    if (audit) ops = [...ops, { ...doc(collection(recordsClient, 'activities')), mode: 'set', data: audit.data }];
    const body = { operationId: crypto.randomUUID(), ops, reads };
    try {
        await request('/api/hvn/write', body);
    } catch (error) {
        if (error instanceof ApiError && error.status < 500) throw error;
        await request('/api/hvn/write', body);
    }
    invalidate(ops.map(item => item.resource));
    audit?.onSuccess();
}

export function writeBatch(_client: RecordsClient) {
    const changes: Change[] = [];
    return {
        set: (ref: Ref, data: DocumentData) => { changes.push({ ...ref, mode: 'set', data }); },
        update: (ref: Ref, data: DocumentData) => { changes.push({ ...ref, mode: 'update', data }); },
        delete: (ref: Ref) => { changes.push({ ...ref, mode: 'delete' }); },
        commit: (audit?: ActivityAudit) => commit(changes, [], audit),
    };
}

export function addDoc(base: Collection, data: DocumentData, audit?: ActivityAudit) {
    const ref = doc(base);
    return commit([{ ...ref, mode: 'set', data }], [], audit).then(() => ref);
}
export function updateDoc(ref: Ref, data: DocumentData, audit?: ActivityAudit) { return commit([{ ...ref, mode: 'update', data }], [], audit); }
export function deleteDoc(ref: Ref, audit?: ActivityAudit) { return commit([{ ...ref, mode: 'delete' }], [], audit); }

export async function runTransaction<T>(_client: RecordsClient, work: (transaction: {
    get: typeof getDoc;
    set: (ref: Ref, data: DocumentData) => void;
    update: (ref: Ref, data: DocumentData) => void;
    delete: (ref: Ref) => void;
}) => Promise<T>) {
    const changes: Change[] = [];
    const reads: Precondition[] = [];
    const result = await work({
        get: async ref => {
            const value = await getDoc(ref);
            reads.push({ ...ref, revision: value.revision });
            return value;
        },
        set: (ref, data) => { changes.push({ ...ref, mode: 'set', data }); },
        update: (ref, data) => { changes.push({ ...ref, mode: 'update', data }); },
        delete: ref => { changes.push({ ...ref, mode: 'delete' }); },
    });
    await commit(changes, reads);
    return result;
}
