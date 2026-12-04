export class Timestamp {
    constructor(readonly seconds: number, readonly nanoseconds: number) {}

    static fromMillis(ms: number) {
        if (!Number.isFinite(ms)) throw new Error('Invalid date.');
        const seconds = Math.floor(ms / 1000);
        return new Timestamp(seconds, Math.floor((ms - seconds * 1000) * 1e6));
    }
    static fromDate(date: Date) { return Timestamp.fromMillis(date.getTime()); }
    static now() { return Timestamp.fromMillis(Date.now()); }
    toMillis() { return this.seconds * 1000 + this.nanoseconds / 1e6; }
    toDate() { return new Date(this.toMillis()); }
    toJSON() { return { $date: [this.seconds, this.nanoseconds] }; }
}

export function deserialize(value: any): any {
    if (Array.isArray(value)) return value.map(deserialize);
    if (!value || typeof value !== 'object') return value;
    if (Object.keys(value).length === 1 && Array.isArray(value.$date) && value.$date.length === 2) {
        return new Timestamp(value.$date[0], value.$date[1]);
    }
    return Object.fromEntries(Object.entries(value).map(([key, field]) => [key, deserialize(field)]));
}
