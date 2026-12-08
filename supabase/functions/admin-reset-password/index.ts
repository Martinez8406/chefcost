import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Sets another user's password. The caller must present a real user JWT,
// and public.has_role must confirm that user has the admin role in
// public.user_roles. The service role key is used only after that check.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return jsonResponse({ ok: false, error: "Authentication required" }, 401);
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return jsonResponse({ ok: false, error: "Authentication required" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("admin-reset-password is missing Supabase environment variables");
    return jsonResponse({ ok: false, error: "Server misconfigured" }, 500);
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  const caller = userData?.user;
  const callerId = caller?.id ?? "";
  const tokenRole = caller?.role;

  // getUser() validates the JWT with Auth. Admin is decided from user_roles
  // via has_role, never from user_metadata (that claim is user-editable).
  if (
    userError ||
    !caller ||
    caller.is_anonymous ||
    tokenRole === "anon" ||
    tokenRole === "service_role" ||
    !UUID_RE.test(callerId)
  ) {
    console.error("JWT verification failed");
    return jsonResponse({ ok: false, error: "Invalid or expired token" }, 401);
  }

  const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", {
    _user_id: callerId,
    _role: "admin",
  });

  if (roleError) {
    console.error("Admin role check failed:", roleError.message);
    return jsonResponse({ ok: false, error: "Could not verify admin role" }, 500);
  }

  if (isAdmin !== true) {
    return jsonResponse({ ok: false, error: "Admin role required" }, 403);
  }

  let body: { userId?: unknown; newPassword?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON body" }, 400);
  }

  const userId = typeof body.userId === "string" ? body.userId.trim() : "";
  const newPassword = body.newPassword;

  if (!UUID_RE.test(userId)) {
    return jsonResponse({ ok: false, error: "userId must be a UUID" }, 400);
  }

  if (typeof newPassword !== "string" || newPassword.length < 6 || newPassword.length > 128) {
    return jsonResponse(
      { ok: false, error: "newPassword must be a string of 6 to 128 characters" },
      400,
    );
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error } = await admin.auth.admin.updateUserById(userId, { password: newPassword });
  if (error) {
    console.error("Password update failed for", userId, error.message);
    return jsonResponse({ ok: false, error: error.message }, 400);
  }

  console.log("Password updated by admin", callerId, "for user", userId);
  return jsonResponse({ ok: true }, 200);
});
