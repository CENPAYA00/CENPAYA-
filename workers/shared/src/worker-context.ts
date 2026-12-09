import type { Env } from "../../shared/src/types.js";
import { createDb, type SupabaseDatabase } from "../../shared/src/supabase-db.js";
export function withDb(raw: Env): Env { return { ...raw, DB: createDb(raw) as SupabaseDatabase }; }
