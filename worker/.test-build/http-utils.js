export function originAllowed(request, configuredOrigin) {
    const origin = request.headers.get('Origin');
    return (origin === null ||
        (typeof configuredOrigin === 'string' &&
            configuredOrigin.length > 0 &&
            origin === configuredOrigin));
}
export function corsHeaders(request, configuredOrigin) {
    const headers = new Headers({
        'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'access-control-allow-headers': 'authorization, content-type, idempotency-key, x-cenpaya-signature',
        'access-control-expose-headers': 'x-request-id',
        'access-control-max-age': '86400',
        vary: 'Origin',
    });
    const origin = request.headers.get('Origin');
    if (origin && configuredOrigin && origin === configuredOrigin) {
        headers.set('access-control-allow-origin', origin);
    }
    return headers;
}
export function jsonResponse(body, status = 200, headers) {
    const responseHeaders = new Headers(headers);
    responseHeaders.set('content-type', 'application/json; charset=utf-8');
    responseHeaders.set('cache-control', 'no-store');
    return new Response(JSON.stringify(body), {
        status,
        headers: responseHeaders,
    });
}
export function bearerToken(request) {
    const value = request.headers.get('Authorization');
    if (!value)
        return null;
    const match = /^Bearer\s+([^\s]+)$/i.exec(value.trim());
    return match?.[1] ?? null;
}
export async function readBodyText(request, maxBytes = 65_536) {
    const declaredLength = Number(request.headers.get('content-length'));
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
        return null;
    }
    const body = await request.text();
    if (new TextEncoder().encode(body).byteLength > maxBytes) {
        return null;
    }
    return body;
}
export async function readJsonObject(request, maxBytes = 16_384) {
    const contentType = request.headers
        .get('content-type')
        ?.split(';', 1)[0]
        .trim()
        .toLowerCase();
    if (contentType !== 'application/json')
        return null;
    const body = await readBodyText(request, maxBytes);
    if (body === null)
        return null;
    try {
        const value = JSON.parse(body);
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
            return null;
        }
        return value;
    }
    catch {
        return null;
    }
}
