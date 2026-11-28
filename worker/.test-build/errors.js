export class HttpError extends Error {
    status;
    code;
    details;
    constructor(status, code, message, details) {
        super(message ?? code);
        this.name = 'HttpError';
        this.status = status;
        this.code = code;
        this.details = details;
    }
}
export class DatabaseError extends Error {
    code;
    constructor(code, message) {
        super(message ?? code);
        this.name = 'DatabaseError';
        this.code = code;
    }
}
export function errorPayload(code, message, details) {
    return {
        error: {
            code,
            ...(message ? { message } : {}),
            ...(details ? { details } : {}),
        },
    };
}
