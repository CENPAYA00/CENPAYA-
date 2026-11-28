import { HttpError } from './errors.js';
import { asUuid } from './validation.js';
import { bearerToken } from './http-utils.js';
const CLOCK_SKEW_SECONDS = 30;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function decodeBase64Url(value) {
    if (!/^[A-Za-z0-9_-]*$/.test(value)) {
        throw new HttpError(401, 'invalid_token');
    }
    const padded = value.replace(/-/g, '+').replace(/_/g, '/');
    const padding = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
    try {
        const decoded = atob(padded + padding);
        const bytes = new Uint8Array(decoded.length);
        for (let index = 0; index < decoded.length; index++) {
            bytes[index] = decoded.charCodeAt(index);
        }
        return bytes;
    }
    catch {
        throw new HttpError(401, 'invalid_token');
    }
}
function decodeJson(value) {
    try {
        const parsed = JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw new Error('token segment is not an object');
        }
        return parsed;
    }
    catch {
        throw new HttpError(401, 'invalid_token');
    }
}
function finiteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}
function audienceMatches(claim, expected) {
    if (!expected)
        return true;
    if (typeof claim === 'string')
        return claim === expected;
    if (Array.isArray(claim))
        return claim.includes(expected);
    return false;
}
function roleFromClaims(payload) {
    const direct = typeof payload.role === 'string' ? payload.role.trim() : '';
    if (direct)
        return direct;
    const appMetadata = payload.app_metadata;
    if (appMetadata && typeof appMetadata === 'object' && !Array.isArray(appMetadata)) {
        const role = appMetadata.role;
        if (typeof role === 'string' && role.trim())
            return role.trim();
    }
    return 'user';
}
function permissionsFromClaims(payload) {
    const raw = payload.permissions;
    if (!Array.isArray(raw))
        return [];
    return raw.filter((value) => typeof value === 'string');
}
function toAuthUser(claims) {
    if (claims.role !== 'user' && claims.role !== 'support_agent' &&
        claims.role !== 'super_admin' && claims.role !== 'owner') {
        throw new HttpError(403, 'role_not_allowed');
    }
    return {
        id: claims.sub,
        role: claims.role,
        permissions: claims.permissions,
        claims,
    };
}
export async function verifyAuthToken(token, config, nowSeconds = Math.floor(Date.now() / 1000)) {
    if (typeof token !== 'string' || token.length < 32 || token.length > 8192) {
        throw new HttpError(401, 'invalid_token');
    }
    const parts = token.split('.');
    if (parts.length !== 3) {
        throw new HttpError(401, 'invalid_token');
    }
    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    const header = decodeJson(encodedHeader);
    if (header.alg !== 'HS256') {
        throw new HttpError(401, 'unsupported_token_algorithm');
    }
    const signingInput = new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`);
    const signature = decodeBase64Url(encodedSignature);
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(config.authJwtSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const valid = await crypto.subtle.verify('HMAC', key, signature, signingInput);
    if (!valid) {
        throw new HttpError(401, 'invalid_token_signature');
    }
    const payload = decodeJson(encodedPayload);
    const exp = finiteNumber(payload.exp);
    if (exp === undefined || exp + CLOCK_SKEW_SECONDS < nowSeconds) {
        throw new HttpError(401, 'token_expired');
    }
    const nbf = finiteNumber(payload.nbf);
    if (nbf !== undefined && nbf - CLOCK_SKEW_SECONDS > nowSeconds) {
        throw new HttpError(401, 'token_not_yet_valid');
    }
    const iat = finiteNumber(payload.iat);
    if (iat !== undefined && iat - CLOCK_SKEW_SECONDS > nowSeconds) {
        throw new HttpError(401, 'token_issued_in_the_future');
    }
    if (config.authJwtIssuer && payload.iss !== config.authJwtIssuer) {
        throw new HttpError(401, 'token_issuer_invalid');
    }
    if (!audienceMatches(payload.aud, config.authJwtAudience)) {
        throw new HttpError(401, 'token_audience_invalid');
    }
    const subject = typeof payload.sub === 'string' ? payload.sub.trim() : '';
    if (!UUID_PATTERN.test(subject)) {
        throw new HttpError(401, 'token_subject_invalid');
    }
    return toAuthUser({
        sub: subject,
        role: roleFromClaims(payload),
        permissions: permissionsFromClaims(payload),
        exp,
        ...(iat !== undefined ? { iat } : {}),
        ...(nbf !== undefined ? { nbf } : {}),
        ...(typeof payload.iss === 'string' ? { iss: payload.iss } : {}),
        ...(typeof payload.aud === 'string' || Array.isArray(payload.aud)
            ? { aud: payload.aud }
            : {}),
    });
}
export async function authenticateRequest(request, config) {
    const token = bearerToken(request);
    if (!token) {
        throw new HttpError(401, 'authentication_required');
    }
    return verifyAuthToken(token, config);
}
export function requireAdmin(user) {
    if (user.role !== 'owner' && user.role !== 'super_admin') {
        throw new HttpError(403, 'admin_required');
    }
}
export function requireFinancialReadAccess(user) {
    if (user.role === 'owner' || user.role === 'super_admin')
        return;
    if (user.role === 'support_agent' &&
        user.permissions.includes('can_view_finances')) {
        return;
    }
    throw new HttpError(403, 'admin_required');
}
export function assertSameUser(authenticatedUserId, requestedUserId) {
    const requested = asUuid(requestedUserId, 'user_id');
    if (requested !== authenticatedUserId) {
        throw new HttpError(403, 'user_mismatch');
    }
    return requested;
}
