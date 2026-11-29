import { ConfigurationError, readConfig, readDatabaseConfig, } from './config.js';
import { authenticateRequest, requireAdmin, requireFinancialReadAccess, } from './auth.js';
import { DatabaseError, HttpError, errorPayload } from './errors.js';
import { checkDatabaseHealth, createDatabaseClient, probeFinancialDatabase, } from './database.js';
import { corsHeaders, jsonResponse, originAllowed } from './http-utils.js';
import { Router } from './router.js';
import { routes } from './routes.js';
const router = new Router(routes);
const DATABASE_STATUS = {
    insufficient_funds: 409,
    account_unavailable: 403,
    admin_required: 403,
    user_mismatch: 403,
    self_transfer_not_allowed: 400,
    source_not_allowed: 400,
    amount_below_minimum: 422,
    withdrawal_limit_exceeded: 422,
    invalid_amount: 400,
    invalid_bucket: 400,
    user_not_found: 404,
    recipient_not_found: 404,
    order_not_found: 404,
    service_order_not_found: 404,
    listing_not_found: 404,
    service_not_found: 404,
    withdrawal_not_found: 404,
    deposit_not_found: 404,
    referral_not_found: 404,
    order_not_delivered: 422,
    photo_proof_required: 422,
    order_already_released: 409,
    order_disputed: 409,
    withdrawal_not_pending: 409,
    deposit_already_completed: 409,
    membership_already_active: 409,
    duplicate_referral: 409,
    referral_not_eligible: 422,
    seller_mismatch: 403,
    buyer_mismatch: 403,
    unsupported_payment_method: 422,
    setting_not_allowed: 422,
    database_error: 503,
    database_unavailable: 503,
    supabase_configuration_missing: 503,
};
function responseWithRequestId(response, requestId) {
    response.headers.set('x-request-id', requestId);
    return response;
}
function toErrorResponse(error, headers, requestId) {
    if (error instanceof HttpError) {
        return responseWithRequestId(jsonResponse(errorPayload(error.code, error.message !== error.code ? error.message : undefined, error.details), error.status, headers), requestId);
    }
    if (error instanceof ConfigurationError) {
        return responseWithRequestId(jsonResponse(errorPayload(error.code), 503, headers), requestId);
    }
    if (error instanceof DatabaseError) {
        const status = DATABASE_STATUS[error.code] ?? 400;
        return responseWithRequestId(jsonResponse(errorPayload(status >= 500 ? 'database_unavailable' : error.code), status, headers), requestId);
    }
    return responseWithRequestId(jsonResponse(errorPayload('internal_error'), 500, headers), requestId);
}
async function handleDatabaseHealth(request, env, headers) {
    try {
        const database = createDatabaseClient(readDatabaseConfig(env));
        const healthy = await checkDatabaseHealth(() => probeFinancialDatabase(database));
        return jsonResponse({ status: healthy ? 'ok' : 'unavailable' }, healthy ? 200 : 503, headers);
    }
    catch {
        return jsonResponse({ status: 'unavailable' }, 503, headers);
    }
}
async function handleRequest(request, env, headers, requestId) {
    const url = new URL(request.url);
    if (!originAllowed(request, env.CENPAYA_ORIGIN)) {
        throw new HttpError(403, 'origin_not_allowed');
    }
    if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers });
    }
    if (url.pathname === '/healthz' && request.method === 'GET') {
        return jsonResponse({ status: 'ok' }, 200, headers);
    }
    if (url.pathname === '/api/v1/healthz/db' && request.method === 'GET') {
        return handleDatabaseHealth(request, env, headers);
    }
    const matched = router.match(request.method, url.pathname);
    if (!matched) {
        throw new HttpError(404, 'not_found');
    }
    let user = null;
    if (matched.route.access !== 'public') {
        const config = readConfig(env);
        user = await authenticateRequest(request, config);
        if (matched.route.access === 'admin') {
            requireAdmin(user);
        }
        else if (matched.route.access === 'financial-read') {
            requireFinancialReadAccess(user);
        }
    }
    if (!user && matched.route.access !== 'public') {
        throw new HttpError(401, 'authentication_required');
    }
    const database = createDatabaseClient(readDatabaseConfig(env));
    const context = {
        request,
        env,
        url,
        params: matched.params,
        user: user,
        database,
    };
    return matched.route.handler(context);
}
export default {
    async fetch(request, env) {
        const headers = corsHeaders(request, env.CENPAYA_ORIGIN);
        const requestId = crypto.randomUUID();
        try {
            return responseWithRequestId(await handleRequest(request, env, headers, requestId), requestId);
        }
        catch (error) {
            return toErrorResponse(error, headers, requestId);
        }
    },
    async scheduled(_controller, env, ctx) {
        try {
            const database = createDatabaseClient(readDatabaseConfig(env));
            ctx.waitUntil(Promise.resolve(database.rpc('cenpaya_auto_release_due_orders', { p_limit: 100 })));
        }
        catch {
            // Scheduled maintenance is best-effort; failures are recorded by the SQL function.
        }
    },
};
