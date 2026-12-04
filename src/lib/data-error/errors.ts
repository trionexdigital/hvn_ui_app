export class DataPermissionError extends Error {
    constructor(readonly context: { path: string; operation: string; requestResourceData?: unknown }, cause?: unknown) {
        super(cause instanceof Error ? cause.message : 'The operation could not be completed. Refresh and try again.');
    }
}
