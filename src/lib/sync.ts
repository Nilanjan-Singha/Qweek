import type { CadenceData } from "./types";
import { getSupabaseBrowserClient } from "./supabase/client";

/**
 * Pulls the authenticated user's cloud workspace from Supabase Postgres.
 * Returns null if unauthenticated or Supabase isn't configured yet.
 */
export async function pullWorkspaceFromCloud(): Promise<CadenceData | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("workspaces")
    .select("data")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data?.data) return null;
  const payload = data.data as CadenceData;
  if (!payload.tasks || !payload.lists || !payload.settings) return null;
  return payload;
}

/**
 * Upserts the authenticated user's workspace into Supabase Postgres.
 */
export async function pushWorkspaceToCloud(
  workspace: CadenceData
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return { ok: false, error: "Supabase not configured" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { error } = await supabase.from("workspaces").upsert(
    {
      user_id: user.id,
      data: workspace,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
