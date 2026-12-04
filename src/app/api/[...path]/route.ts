import type { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const allowed = [
    /^auth\/(login|logout|session|activity)$/,
    /^admin\/(users|delete-user|update-user)$/,
    /^hvn\/(snapshot|read|write|events|sell)$/,
    /^sales\/[^/]+\/cancel$/,
    /^postpaid\/[^/]+\/(bills\/[12]\/pay|undo-payment)$/,
];

async function proxy(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
    const { path } = await params;
    if (!allowed.some(pattern => pattern.test(path.join('/')))) return new Response(null, { status: 404 });
    const backend = process.env.HVN_BACKEND_URL;
    if (!backend) return Response.json({ error: 'The HVN backend is unavailable.' }, { status: 503 });
    const url = new URL('/api/' + path.map(encodeURIComponent).join('/'), backend);
    url.search = request.nextUrl.search;
    const headers = new Headers();
    for (const key of ['cookie', 'origin', 'content-type']) {
        const value = request.headers.get(key);
        if (value) headers.set(key, value);
    }
    const isWrite = request.method !== 'GET';
    if (Number(request.headers.get('content-length')) > 16 * 1024 * 1024) return new Response(null, { status: 413 });
    const body = isWrite ? await request.arrayBuffer() : undefined;
    if (body && body.byteLength > 16 * 1024 * 1024) return new Response(null, { status: 413 });
    try {
        const upstream = await fetch(url, {
            method: request.method, body, headers,
            cache: 'no-store', redirect: 'error', signal: request.signal,
        });
        const outgoing = new Headers({ 'Cache-Control': 'private, no-store' });
        for (const key of ['content-type', 'x-accel-buffering', 'retry-after']) {
            const value = upstream.headers.get(key);
            if (value) outgoing.set(key, value);
        }
        for (const cookie of upstream.headers.getSetCookie()) outgoing.append('Set-Cookie', cookie);
        return new Response(upstream.body, { status: upstream.status, headers: outgoing });
    } catch {
        return Response.json({ error: 'The HVN backend is unavailable.' }, { status: 503 });
    }
}

export const GET = proxy;
export const POST = proxy;
