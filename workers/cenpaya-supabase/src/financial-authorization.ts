/**
 * Read only the role needed to authorize financial administration.
 * User profile, moderation and membership data are outside this Worker.
 */
export async function readFinancialAdminRole(
  supabase: any,
  userId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("users")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (error || !data || typeof data.role !== "string") return null;
  return data.role;
}
