export class ConfigurationError extends Error {
    code;
    constructor(code, message) {
        super(message ?? code);
        this.name = 'ConfigurationError';
        this.code = code;
    }
}
function required(value, name) {
    const trimmed = typeof value === 'string' ? value.trim() : '';
    if (!trimmed) {
        throw new ConfigurationError('server_configuration_missing', `${name} is not configured.`);
    }
    return trimmed;
}
function optional(value) {
    const trimmed = typeof value === 'string' ? value.trim() : '';
    return trimmed || undefined;
}
export function readConfig(env) {
    return {
        supabaseUrl: required(env.SUPABASE_URL, 'SUPABASE_URL').replace(/\/+$/, ''),
        supabaseServiceRoleKey: required(env.SUPABASE_SERVICE_ROLE_KEY, 'SUPABASE_SERVICE_ROLE_KEY'),
        allowedOrigin: required(env.CENPAYA_ORIGIN, 'CENPAYA_ORIGIN'),
        authJwtSecret: required(env.AUTH_JWT_SECRET, 'AUTH_JWT_SECRET'),
        authJwtIssuer: optional(env.AUTH_JWT_ISSUER),
        authJwtAudience: optional(env.AUTH_JWT_AUDIENCE),
        paymentWebhookSecret: optional(env.PAYMENT_WEBHOOK_SECRET),
    };
}
export function readDatabaseConfig(env) {
    return {
        supabaseUrl: required(env.SUPABASE_URL, 'SUPABASE_URL').replace(/\/+$/, ''),
        supabaseServiceRoleKey: required(env.SUPABASE_SERVICE_ROLE_KEY, 'SUPABASE_SERVICE_ROLE_KEY'),
    };
}
