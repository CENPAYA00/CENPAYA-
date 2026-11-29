import { createClient } from '@supabase/supabase-js';
import { DatabaseError } from './errors.js';
const HEALTH_TABLE = 'wallets';
const HEALTH_COLUMN = 'user_id';
const SAFE_DATABASE_CODE = /^[a-z][a-z0-9_]{2,64}$/;
function normalizeRpcError(error) {
    const raw = typeof error.message === 'string' ? error.message.trim() : '';
    const code = SAFE_DATABASE_CODE.test(raw) ? raw : 'database_error';
    return new DatabaseError(code, raw || undefined);
}
export function createDatabaseClient(config) {
    const url = typeof config.supabaseUrl === 'string' ? config.supabaseUrl.trim() : '';
    const serviceRoleKey = typeof config.supabaseServiceRoleKey === 'string'
        ? config.supabaseServiceRoleKey.trim()
        : '';
    if (!url || !serviceRoleKey) {
        throw new DatabaseError('supabase_configuration_missing', 'Supabase configuration is missing.');
    }
    const client = createClient(url, serviceRoleKey, {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
        },
        global: {
            headers: {
                'x-application-name': 'cenpaya-financial-worker',
            },
        },
    });
    return client;
}
export async function callRpc(client, functionName, args = {}) {
    const { data, error } = await client.rpc(functionName, args);
    if (error) {
        throw normalizeRpcError(error);
    }
    if (data === null || data === undefined) {
        return {};
    }
    return data;
}
/**
 * Probe the financial schema through the server-side Supabase client.
 * The service-role key never leaves the Worker.
 */
export async function probeFinancialDatabase(client) {
    const { error } = await client
        .from(HEALTH_TABLE)
        .select(HEALTH_COLUMN, { head: true, count: 'exact' })
        .limit(1);
    return error === null;
}
export async function checkDatabaseHealth(probe) {
    try {
        return await probe();
    }
    catch {
        return false;
    }
}
