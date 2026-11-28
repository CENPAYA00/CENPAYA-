import { callRpc } from '../database.js';
import { HttpError } from '../errors.js';
import { jsonResponse, readBodyText, readJsonObject } from '../http-utils.js';
import { asBoolean, asEnum, asIdempotencyKey, asInteger, asMoney, asNonNegativeMoney, asOptionalString, asString, asUuid, normalizeCurrency, queryInteger, } from '../validation.js';
import { requireAdmin, requireFinancialReadAccess, } from '../auth.js';
const WITHDRAWAL_SOURCES = ['funds', 'referral'];
const PROVIDERS = [
    'mtn_momo',
    'orange_money',
    'airtel_money',
    'moov_money',
    'cinetpay',
    'campay',
    'fapshi',
    'pawapay',
    'flutterwave',
];
const ESCROW_ACTIONS = ['release', 'refund', 'cancel', 'dispute'];
const ESCROW_KINDS = ['order', 'service'];
function objectResult(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new HttpError(502, 'invalid_database_response');
    }
    return value;
}
async function rpc(context, functionName, args) {
    return objectResult(await callRpc(context.database, functionName, args));
}
async function requireJsonBody(request, maxBytes = 32_768) {
    const body = await readJsonObject(request, maxBytes);
    if (!body) {
        throw new HttpError(400, 'invalid_json_body');
    }
    return body;
}
function provider(value) {
    return asEnum(value, 'provider', PROVIDERS);
}
function commonWalletArgs(context) {
    return { p_user_id: context.user.id };
}
function listLimit(context) {
    return queryInteger(context.url, 'limit', {
        defaultValue: 50,
        min: 1,
        max: 200,
    });
}
export async function getWallet(context) {
    const result = await rpc(context, 'cenpaya_wallet_get', commonWalletArgs(context));
    return jsonResponse(result, 200);
}
export async function listTransactions(context) {
    const result = await rpc(context, 'cenpaya_list_user_ledger', {
        ...commonWalletArgs(context),
        p_limit: listLimit(context),
    });
    return jsonResponse(result, 200);
}
export async function listWithdrawals(context) {
    const result = await rpc(context, 'cenpaya_list_user_withdrawals', {
        ...commonWalletArgs(context),
        p_limit: listLimit(context),
    });
    return jsonResponse(result, 200);
}
export async function requestWithdrawal(context) {
    const body = await requireJsonBody(context.request);
    const idempotencyKey = asIdempotencyKey(context.request, body);
    const source = asEnum(body.source, 'source', WITHDRAWAL_SOURCES);
    const amount = asMoney(body.amount, 'amount');
    const withdrawalProvider = provider(body.provider);
    const phoneNumber = asString(body.phone_number, 'phone_number', {
        min: 6,
        max: 32,
    });
    const countryIso = asOptionalString(body.country_iso, 'country_iso', {
        max: 2,
    });
    const result = await rpc(context, 'cenpaya_request_withdrawal', {
        ...commonWalletArgs(context),
        p_source: source,
        p_amount: amount,
        p_provider: withdrawalProvider,
        p_phone_number: phoneNumber,
        p_country_iso: countryIso?.toUpperCase() ?? null,
        p_idempotency_key: idempotencyKey,
    });
    return jsonResponse(result, 201);
}
export async function listDeposits(context) {
    const result = await rpc(context, 'cenpaya_list_user_deposits', {
        ...commonWalletArgs(context),
        p_limit: listLimit(context),
    });
    return jsonResponse(result, 200);
}
export async function initiateDeposit(context) {
    const body = await requireJsonBody(context.request);
    const idempotencyKey = asIdempotencyKey(context.request, body);
    const amount = asMoney(body.amount, 'amount');
    const depositProvider = provider(body.provider);
    const phoneNumber = asString(body.phone_number, 'phone_number', {
        min: 6,
        max: 32,
    });
    const countryIso = asOptionalString(body.country_iso, 'country_iso', {
        max: 2,
    });
    const paymentMethod = asOptionalString(body.payment_method, 'payment_method', {
        max: 64,
    });
    const providerReference = asOptionalString(body.provider_reference, 'provider_reference', { max: 200 });
    const result = await rpc(context, 'cenpaya_initiate_deposit', {
        ...commonWalletArgs(context),
        p_amount: amount,
        p_provider: depositProvider,
        p_phone_number: phoneNumber,
        p_country_iso: countryIso?.toUpperCase() ?? null,
        p_payment_method: paymentMethod,
        p_provider_reference: providerReference,
        p_idempotency_key: idempotencyKey,
    });
    return jsonResponse(result, 201);
}
export async function transferFunds(context) {
    const body = await requireJsonBody(context.request);
    const idempotencyKey = asIdempotencyKey(context.request, body);
    const recipientId = asUuid(body.recipient_id, 'recipient_id');
    const amount = asMoney(body.amount, 'amount');
    const note = asOptionalString(body.note, 'note', { max: 200 });
    const currency = normalizeCurrency(body.currency_code);
    const result = await rpc(context, 'cenpaya_transfer_funds', {
        ...commonWalletArgs(context),
        p_recipient_id: recipientId,
        p_amount: amount,
        p_currency_code: currency,
        p_note: note,
        p_idempotency_key: idempotencyKey,
    });
    return jsonResponse(result, 201);
}
export async function referralDashboard(context) {
    const result = await rpc(context, 'cenpaya_referral_dashboard', commonWalletArgs(context));
    return jsonResponse(result, 200);
}
export async function requestReferralWithdrawal(context) {
    const body = await requireJsonBody(context.request);
    const idempotencyKey = asIdempotencyKey(context.request, body);
    const amount = asMoney(body.amount, 'amount');
    const withdrawalProvider = provider(body.provider);
    const phoneNumber = asString(body.phone_number, 'phone_number', {
        min: 6,
        max: 32,
    });
    const result = await rpc(context, 'cenpaya_request_referral_withdrawal', {
        ...commonWalletArgs(context),
        p_amount: amount,
        p_provider: withdrawalProvider,
        p_phone_number: phoneNumber,
        p_idempotency_key: idempotencyKey,
    });
    return jsonResponse(result, 201);
}
export async function membershipStatus(context) {
    const result = await rpc(context, 'cenpaya_membership_status', commonWalletArgs(context));
    return jsonResponse(result, 200);
}
export async function purchaseMembership(context) {
    const body = await requireJsonBody(context.request);
    const idempotencyKey = asIdempotencyKey(context.request, body);
    const paymentMethod = asEnum(body.payment_method, 'payment_method', [
        'wallet',
        'cinetpay',
        'campay',
        'fapshi',
        'pawapay',
        'flutterwave',
    ]);
    const renew = body.renew === undefined ? false : asBoolean(body.renew, 'renew');
    const result = await rpc(context, 'cenpaya_purchase_membership', {
        ...commonWalletArgs(context),
        p_payment_method: paymentMethod,
        p_renew: renew,
        p_idempotency_key: idempotencyKey,
    });
    return jsonResponse(result, 201);
}
export async function financialConfig(context) {
    const result = await rpc(context, 'cenpaya_financial_config', {
        ...commonWalletArgs(context),
    });
    return jsonResponse(result, 200);
}
export async function createOrder(context) {
    const body = await requireJsonBody(context.request);
    const idempotencyKey = asIdempotencyKey(context.request, body);
    const listingId = asUuid(body.listing_id, 'listing_id');
    const sellerId = asUuid(body.seller_id, 'seller_id');
    const amount = asMoney(body.amount, 'amount');
    const currency = normalizeCurrency(body.currency_code);
    const shipping = {
        country: asOptionalString(body.shipping_country, 'shipping_country', {
            max: 2,
        }),
        region: asOptionalString(body.shipping_region, 'shipping_region', {
            max: 120,
        }),
        city: asOptionalString(body.shipping_city, 'shipping_city', { max: 120 }),
        address: asOptionalString(body.shipping_address, 'shipping_address', {
            max: 500,
        }),
    };
    const paymentMethod = asEnum(body.payment_method, 'payment_method', [
        'wallet',
        'momo',
    ]);
    const paymentPhone = asOptionalString(body.payment_phone, 'payment_phone', {
        max: 32,
    });
    const result = await rpc(context, 'cenpaya_create_order', {
        ...commonWalletArgs(context),
        p_listing_id: listingId,
        p_seller_id: sellerId,
        p_amount: amount,
        p_currency_code: currency,
        p_shipping: shipping,
        p_payment_method: paymentMethod,
        p_payment_phone: paymentPhone,
        p_idempotency_key: idempotencyKey,
    });
    return jsonResponse(result, 201);
}
export async function getOrder(context) {
    const result = await rpc(context, 'cenpaya_get_order', {
        ...commonWalletArgs(context),
        p_order_id: asUuid(context.params.id, 'order_id'),
    });
    return jsonResponse(result, 200);
}
export async function listOrders(context) {
    const result = await rpc(context, 'cenpaya_list_orders', {
        ...commonWalletArgs(context),
        p_limit: listLimit(context),
    });
    return jsonResponse(result, 200);
}
export async function deliverOrder(context) {
    const body = await requireJsonBody(context.request);
    const result = await rpc(context, 'cenpaya_order_deliver', {
        ...commonWalletArgs(context),
        p_order_id: asUuid(context.params.id, 'order_id'),
        p_photo_url: asOptionalString(body.photo_url, 'photo_url', { max: 2048 }),
        p_photo_hash: asOptionalString(body.photo_hash, 'photo_hash', {
            max: 512,
        }),
    });
    return jsonResponse(result, 200);
}
export async function confirmOrder(context) {
    const result = await rpc(context, 'cenpaya_order_confirm', {
        ...commonWalletArgs(context),
        p_order_id: asUuid(context.params.id, 'order_id'),
    });
    return jsonResponse(result, 200);
}
export async function disputeOrder(context) {
    const body = await requireJsonBody(context.request);
    const result = await rpc(context, 'cenpaya_order_dispute', {
        ...commonWalletArgs(context),
        p_order_id: asUuid(context.params.id, 'order_id'),
        p_reason: asString(body.reason, 'reason', { min: 10, max: 2000 }),
    });
    return jsonResponse(result, 201);
}
export async function createServiceOrder(context) {
    const body = await requireJsonBody(context.request);
    const idempotencyKey = asIdempotencyKey(context.request, body);
    const result = await rpc(context, 'cenpaya_create_service_order', {
        ...commonWalletArgs(context),
        p_service_id: asUuid(body.service_id, 'service_id'),
        p_package_id: asUuid(body.package_id, 'package_id'),
        p_requirements: asString(body.requirements, 'requirements', {
            min: 3,
            max: 5000,
        }),
        p_idempotency_key: idempotencyKey,
    });
    return jsonResponse(result, 201);
}
export async function getServiceOrder(context) {
    const result = await rpc(context, 'cenpaya_get_service_order', {
        ...commonWalletArgs(context),
        p_order_id: asUuid(context.params.id, 'order_id'),
    });
    return jsonResponse(result, 200);
}
export async function listServiceOrders(context) {
    const result = await rpc(context, 'cenpaya_list_service_orders', {
        ...commonWalletArgs(context),
        p_limit: listLimit(context),
    });
    return jsonResponse(result, 200);
}
export async function deliverServiceOrder(context) {
    const body = await requireJsonBody(context.request);
    const result = await rpc(context, 'cenpaya_service_order_deliver', {
        ...commonWalletArgs(context),
        p_order_id: asUuid(context.params.id, 'order_id'),
        p_delivery_note: asString(body.delivery_note, 'delivery_note', {
            min: 3,
            max: 5000,
        }),
        p_delivery_file_url: asOptionalString(body.delivery_file_url, 'delivery_file_url', { max: 2048 }),
    });
    return jsonResponse(result, 200);
}
export async function approveServiceOrder(context) {
    const result = await rpc(context, 'cenpaya_service_order_approve', {
        ...commonWalletArgs(context),
        p_order_id: asUuid(context.params.id, 'order_id'),
    });
    return jsonResponse(result, 200);
}
export async function disputeServiceOrder(context) {
    const body = await requireJsonBody(context.request);
    const result = await rpc(context, 'cenpaya_service_order_dispute', {
        ...commonWalletArgs(context),
        p_order_id: asUuid(context.params.id, 'order_id'),
        p_reason: asString(body.reason, 'reason', { min: 10, max: 2000 }),
    });
    return jsonResponse(result, 201);
}
export async function adminDashboard(context) {
    requireFinancialReadAccess(context.user);
    const result = await rpc(context, 'cenpaya_admin_dashboard', {
        p_admin_id: context.user.id,
    });
    return jsonResponse(result, 200);
}
export async function adminListUsers(context) {
    requireFinancialReadAccess(context.user);
    const search = context.url.searchParams.get('search')?.trim() || null;
    const result = await rpc(context, 'cenpaya_admin_list_users', {
        p_admin_id: context.user.id,
        p_limit: listLimit(context),
        p_offset: queryInteger(context.url, 'offset', {
            defaultValue: 0,
            min: 0,
            max: 100_000,
        }),
        p_search: search,
    });
    return jsonResponse(result, 200);
}
export async function adminSetMembershipExempt(context) {
    requireAdmin(context.user);
    const body = await requireJsonBody(context.request);
    const result = await rpc(context, 'cenpaya_admin_set_membership_exempt', {
        p_admin_id: context.user.id,
        p_user_id: asUuid(context.params.id, 'user_id'),
        p_is_exempt: asBoolean(body.is_membership_exempt, 'is_membership_exempt'),
        p_reason: asOptionalString(body.reason, 'reason', { max: 500 }),
    });
    return jsonResponse(result, 200);
}
export async function adminListWallets(context) {
    requireFinancialReadAccess(context.user);
    const result = await rpc(context, 'cenpaya_admin_list_wallets', {
        p_admin_id: context.user.id,
        p_limit: listLimit(context),
        p_offset: queryInteger(context.url, 'offset', {
            defaultValue: 0,
            min: 0,
            max: 100_000,
        }),
    });
    return jsonResponse(result, 200);
}
export async function adminListWithdrawals(context) {
    requireFinancialReadAccess(context.user);
    const status = context.url.searchParams.get('status')?.trim() || null;
    const result = await rpc(context, 'cenpaya_admin_list_withdrawals', {
        p_admin_id: context.user.id,
        p_limit: listLimit(context),
        p_offset: queryInteger(context.url, 'offset', {
            defaultValue: 0,
            min: 0,
            max: 100_000,
        }),
        p_status: status,
    });
    return jsonResponse(result, 200);
}
export async function adminSettleWithdrawal(context) {
    requireAdmin(context.user);
    const body = await requireJsonBody(context.request);
    const action = asEnum(body.action, 'action', ['approve', 'reject']);
    const result = await rpc(context, 'cenpaya_admin_settle_withdrawal', {
        p_admin_id: context.user.id,
        p_withdrawal_id: asUuid(context.params.id, 'withdrawal_id'),
        p_action: action,
        p_reason: asOptionalString(body.reason, 'reason', { max: 500 }),
    });
    return jsonResponse(result, 200);
}
export async function adminListDeposits(context) {
    requireFinancialReadAccess(context.user);
    const result = await rpc(context, 'cenpaya_admin_list_deposits', {
        p_admin_id: context.user.id,
        p_limit: listLimit(context),
        p_offset: queryInteger(context.url, 'offset', {
            defaultValue: 0,
            min: 0,
            max: 100_000,
        }),
    });
    return jsonResponse(result, 200);
}
export async function adminConfirmDeposit(context) {
    requireAdmin(context.user);
    const body = await requireJsonBody(context.request);
    const result = await rpc(context, 'cenpaya_confirm_deposit', {
        p_provider: provider(body.provider),
        p_provider_reference: asString(body.provider_reference, 'provider_reference', { min: 3, max: 200 }),
        p_user_id: asUuid(body.user_id, 'user_id'),
        p_amount: asMoney(body.amount, 'amount'),
        p_fee: asNonNegativeMoney(body.fee, 'fee'),
        p_currency_code: normalizeCurrency(body.currency_code),
        p_phone_number: asOptionalString(body.phone_number, 'phone_number', {
            max: 32,
        }),
        p_payment_method: asOptionalString(body.payment_method, 'payment_method', {
            max: 64,
        }),
        p_country_iso: asOptionalString(body.country_iso, 'country_iso', {
            max: 2,
        }),
        p_confirmed_by: context.user.id,
    });
    return jsonResponse(result, 200);
}
export async function adminTopupWallet(context) {
    requireAdmin(context.user);
    const body = await requireJsonBody(context.request);
    const result = await rpc(context, 'cenpaya_admin_topup_wallet', {
        p_admin_id: context.user.id,
        p_user_id: asUuid(body.user_id, 'user_id'),
        p_amount: asMoney(body.amount, 'amount'),
        p_reason: asOptionalString(body.reason, 'reason', { max: 500 }),
        p_idempotency_key: asIdempotencyKey(context.request, body),
    });
    return jsonResponse(result, 201);
}
export async function adminFinanceSummary(context) {
    requireFinancialReadAccess(context.user);
    const result = await rpc(context, 'cenpaya_admin_finance_summary', {
        p_admin_id: context.user.id,
    });
    return jsonResponse(result, 200);
}
export async function adminWithdrawGains(context) {
    requireAdmin(context.user);
    const body = await requireJsonBody(context.request);
    const result = await rpc(context, 'cenpaya_admin_withdraw_gains', {
        p_admin_id: context.user.id,
        p_amount: asMoney(body.amount, 'amount'),
        p_idempotency_key: asIdempotencyKey(context.request, body),
    });
    return jsonResponse(result, 201);
}
export async function adminListLedger(context) {
    requireFinancialReadAccess(context.user);
    const flow = context.url.searchParams.get('flow');
    const result = await rpc(context, 'cenpaya_admin_list_ledger', {
        p_admin_id: context.user.id,
        p_limit: listLimit(context),
        p_offset: queryInteger(context.url, 'offset', {
            defaultValue: 0,
            min: 0,
            max: 100_000,
        }),
        p_flow: flow === 'CASH_IN' || flow === 'CASH_OUT' ? flow : null,
    });
    return jsonResponse(result, 200);
}
export async function adminListEscrows(context) {
    requireFinancialReadAccess(context.user);
    const result = await rpc(context, 'cenpaya_admin_list_open_escrows', {
        p_admin_id: context.user.id,
        p_limit: listLimit(context),
    });
    return jsonResponse(result, 200);
}
export async function adminEscrowAction(context) {
    requireAdmin(context.user);
    const body = await requireJsonBody(context.request);
    const kind = asEnum(context.params.kind, 'kind', ESCROW_KINDS);
    const action = asEnum(body.action, 'action', ESCROW_ACTIONS);
    const result = await rpc(context, kind === 'service'
        ? 'cenpaya_admin_service_escrow_action'
        : 'cenpaya_admin_escrow_action', {
        p_admin_id: context.user.id,
        p_order_id: asUuid(context.params.id, 'order_id'),
        p_action: action,
        p_reason: asString(body.reason, 'reason', { min: 10, max: 2000 }),
    });
    return jsonResponse(result, 200);
}
export async function adminSettings(context) {
    requireFinancialReadAccess(context.user);
    const result = await rpc(context, 'cenpaya_admin_list_settings', {
        p_admin_id: context.user.id,
    });
    return jsonResponse(result, 200);
}
export async function adminSetSetting(context) {
    requireAdmin(context.user);
    const body = await requireJsonBody(context.request);
    const result = await rpc(context, 'cenpaya_admin_set_setting', {
        p_admin_id: context.user.id,
        p_key: asString(body.key, 'key', { min: 1, max: 120 }),
        p_value: asString(body.value, 'value', { min: 0, max: 500 }),
    });
    return jsonResponse(result, 200);
}
export async function adminAwardReferral(context) {
    requireAdmin(context.user);
    const body = await requireJsonBody(context.request);
    const result = await rpc(context, 'cenpaya_admin_award_referral', {
        p_admin_id: context.user.id,
        p_referrer_id: asUuid(body.referrer_id, 'referrer_id'),
        p_referred_id: asUuid(body.referred_id, 'referred_id'),
        p_points: asMoney(body.points, 'points'),
        p_idempotency_key: asIdempotencyKey(context.request, body),
    });
    return jsonResponse(result, 201);
}
export async function adminAutoRelease(context) {
    requireAdmin(context.user);
    const body = await readJsonObject(context.request, 4096).catch(() => null);
    const limit = body?.limit === undefined ? 50 : asInteger(body.limit, 'limit', {
        min: 1,
        max: 200,
    });
    const result = await rpc(context, 'cenpaya_auto_release_due_orders', {
        p_limit: limit,
    });
    return jsonResponse(result, 200);
}
export async function paymentWebhook(context) {
    const secret = context.env.PAYMENT_WEBHOOK_SECRET?.trim();
    if (!secret) {
        throw new HttpError(503, 'webhook_not_configured');
    }
    const rawBody = await readBodyText(context.request);
    if (rawBody === null) {
        throw new HttpError(413, 'payload_too_large');
    }
    const signature = context.request.headers.get('x-cenpaya-signature') ?? '';
    if (!(await verifyWebhookSignature(rawBody, signature, secret))) {
        throw new HttpError(401, 'invalid_webhook_signature');
    }
    let body;
    try {
        const parsed = JSON.parse(rawBody);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw new Error('not an object');
        }
        body = parsed;
    }
    catch {
        throw new HttpError(400, 'invalid_json_body');
    }
    const result = await rpc(context, 'cenpaya_confirm_deposit', {
        p_provider: provider(body.provider ?? context.params.provider),
        p_provider_reference: asString(body.provider_reference, 'provider_reference', { min: 3, max: 200 }),
        p_user_id: asUuid(body.user_id, 'user_id'),
        p_amount: asMoney(body.amount, 'amount'),
        p_fee: asNonNegativeMoney(body.fee, 'fee'),
        p_currency_code: normalizeCurrency(body.currency_code),
        p_phone_number: asOptionalString(body.phone_number, 'phone_number', {
            max: 32,
        }),
        p_payment_method: asOptionalString(body.payment_method, 'payment_method', {
            max: 64,
        }),
        p_country_iso: asOptionalString(body.country_iso, 'country_iso', {
            max: 2,
        }),
        p_confirmed_by: null,
    });
    return jsonResponse(result, 200);
}
async function verifyWebhookSignature(rawBody, signatureHeader, secret) {
    const supplied = signatureHeader.trim().replace(/^sha256=/i, '').toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(supplied))
        return false;
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody));
    const computed = Array.from(new Uint8Array(signature))
        .map((value) => value.toString(16).padStart(2, '0'))
        .join('');
    let mismatch = 0;
    for (let index = 0; index < computed.length; index++) {
        mismatch |= computed.charCodeAt(index) ^ supplied.charCodeAt(index);
    }
    return mismatch === 0;
}
