import { HttpError } from './errors.js';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDEMPOTENCY_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;
const MAX_MONEY = 1_000_000_000_000;
function invalid(field, message) {
    throw new HttpError(400, 'invalid_request', message ?? `${field} is invalid.`);
}
export function asUuid(value, field) {
    if (typeof value !== 'string' || !UUID_PATTERN.test(value.trim())) {
        invalid(field, `${field} must be a UUID.`);
    }
    return value.trim().toLowerCase();
}
export function asString(value, field, options = {}) {
    if (typeof value !== 'string') {
        invalid(field, `${field} must be a string.`);
    }
    const trimmed = value.trim();
    const min = options.min ?? 1;
    const max = options.max ?? 2000;
    if (trimmed.length < min || trimmed.length > max) {
        invalid(field, `${field} must be between ${min} and ${max} characters.`);
    }
    return trimmed;
}
export function asOptionalString(value, field, options = {}) {
    if (value === undefined || value === null || value === '')
        return null;
    return asString(value, field, { min: 1, max: options.max ?? 2000 });
}
export function asMoney(value, field) {
    const parsed = typeof value === 'number'
        ? value
        : typeof value === 'string' && value.trim() !== ''
            ? Number(value)
            : Number.NaN;
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > MAX_MONEY) {
        invalid(field, `${field} must be a positive amount.`);
    }
    const rounded = Math.round(parsed * 100) / 100;
    if (rounded <= 0) {
        invalid(field, `${field} must be at least 0.01.`);
    }
    return rounded;
}
export function asNonNegativeMoney(value, field) {
    if (value === undefined || value === null || value === '')
        return 0;
    const parsed = typeof value === 'number' ? value : Number(String(value).trim());
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > MAX_MONEY) {
        invalid(field, `${field} must be a non-negative amount.`);
    }
    return Math.round(parsed * 100) / 100;
}
export function asInteger(value, field, options = {}) {
    const parsed = typeof value === 'number'
        ? value
        : typeof value === 'string' && value.trim() !== ''
            ? Number(value)
            : Number.NaN;
    const min = options.min ?? 0;
    const max = options.max ?? 1000;
    if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
        invalid(field, `${field} must be an integer between ${min} and ${max}.`);
    }
    return parsed;
}
export function asBoolean(value, field) {
    if (typeof value === 'boolean')
        return value;
    if (value === 'true' || value === '1' || value === 1)
        return true;
    if (value === 'false' || value === '0' || value === 0)
        return false;
    invalid(field, `${field} must be a boolean.`);
}
export function asEnum(value, field, allowed) {
    if (typeof value !== 'string' || !allowed.includes(value)) {
        invalid(field, `${field} must be one of: ${allowed.join(', ')}.`);
    }
    return value;
}
export function asIdempotencyKey(request, body) {
    const headerValue = request.headers.get('Idempotency-Key')?.trim();
    const bodyValue = body && typeof body.idempotency_key === 'string'
        ? body.idempotency_key.trim()
        : '';
    const value = headerValue || bodyValue;
    if (!IDEMPOTENCY_PATTERN.test(value)) {
        throw new HttpError(400, 'idempotency_key_required', 'A valid Idempotency-Key header (8-128 safe characters) is required.');
    }
    return value;
}
export function queryInteger(url, name, options) {
    const raw = url.searchParams.get(name);
    if (raw === null || raw.trim() === '')
        return options.defaultValue;
    return asInteger(raw, name, { min: options.min, max: options.max });
}
export function normalizeCurrency(value) {
    const currency = typeof value === 'string' && value.trim()
        ? value.trim().toUpperCase()
        : 'XAF';
    if (!/^[A-Z]{3}$/.test(currency)) {
        invalid('currency_code', 'currency_code must be a 3-letter code.');
    }
    return currency;
}
