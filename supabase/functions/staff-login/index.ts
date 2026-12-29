import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "POST method required" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      return reply({ error: "Server configuration missing" }, 500);
    }

    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return reply({ error: "Owner login required" }, 401);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const token = authorization.slice("Bearer ".length);
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return reply({ error: "Invalid login session" }, 401);

    // Only an active owner membership may create staff accounts.
    const { data: owner, error: ownerError } = await admin
      .from("store_members")
      .select("store_id")
      .eq("user_id", authData.user.id)
      .eq("role", "owner")
      .eq("active", true)
      .maybeSingle();

    if (ownerError || !owner) return reply({ error: "Only an active owner can add staff" }, 403);

    const body = await req.json();
    if (body.action !== "create_staff") return reply({ error: "Invalid action" }, 400);

    const phoneInput = String(body.phone ?? "").trim();
    const phone = phoneInput.replace(/[\s()-]/g, "");
    const password = String(body.password ?? "");
    const staffName = String(body.name ?? "").trim();

    if (!/^\+91[6-9]\d{9}$/.test(phone)) {
      return reply({ error: "Enter a valid Indian mobile number in +91XXXXXXXXXX format" }, 400);
    }
    if (password.length < 12) {
      return reply({ error: "Password must be at least 12 characters" }, 400);
    }
    if (staffName.length < 2 || staffName.length > 80) {
      return reply({ error: "Enter a valid staff name (2–80 characters)" }, 400);
    }

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      phone,
      password,
      phone_confirm: true,
      user_metadata: { name: staffName },
    });

    if (createError || !created.user) {
      return reply({ error: createError?.message ?? "Could not create staff account" }, 400);
    }

    const { error: memberError } = await admin.from("store_members").insert({
      store_id: owner.store_id,
      user_id: created.user.id,
      role: "employee",
      active: true,
    });

    if (memberError) {
      await admin.auth.admin.deleteUser(created.user.id);
      return reply({ error: "Staff membership could not be created", details: memberError.message }, 500);
    }

    return reply({
      success: true,
      message: "Staff account created",
      name: staffName,
      phone,
      role: "employee",
      active: true,
    });
  } catch (error) {
    return reply({ error: error instanceof Error ? error.message : "Unexpected server error" }, 500);
  }
});
