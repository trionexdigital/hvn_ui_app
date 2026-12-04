export class ApiError extends Error {
    constructor(message: string, readonly status: number) { super(message); }
}

export function sessionExpired() {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('hvn:session-expired'));
}

export async function request<T = unknown>(path: string, body?: unknown): Promise<T> {
    const response = await fetch(path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: 'no-store',
        credentials: 'same-origin',
    });
    if (response.status === 204) return undefined as T;
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        if (response.status === 401 && path !== '/api/auth/login' && path !== '/api/auth/session') sessionExpired();
        throw new ApiError(result.error || 'The operation could not be completed. Try again.', response.status);
    }
    return result as T;
}
