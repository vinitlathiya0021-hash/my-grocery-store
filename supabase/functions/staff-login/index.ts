
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  const reply = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
    });

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return reply({ error: "POST method required" }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization");
    const token = authHeader?.replace(/^Bearer\s+/i, "");

    if (!token) {
      return reply({ error: "Owner login required" }, 401);
    }

    const url = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const admin = createClient(url, serviceKey);

    const { data: ownerData, error: ownerError } =
      await admin.auth.getUser(token);

    if (ownerError || !ownerData.user) {
      return reply({ error: "Invalid Owner session" }, 401);
    }

    const { data: membership } = await admin
      .from("store_members")
      .select("store_id, role")
      .eq("user_id", ownerData.user.id)
      .eq("role", "owner")
      .maybeSingle();

    if (!membership) {
      return reply({ error: "Owner permission required" }, 403);
    }

    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const phone = String(body.phone ?? "").replace(/\D/g, "");
    const password = String(body.password ?? "");

    if (!name || phone.length !== 10 || password.length < 12) {
      return reply({
        error: "Name, valid 10-digit mobile number and password of at least 12 characters are required."
      }, 400);
    }

    const staffEmail =
      `staff+${membership.store_id.replace(/-/g, "")}+${phone}@my-grocery-store.invalid`;

    const { data: staff, error: createError } =
      await admin.auth.admin.createUser({
        email: staffEmail,
        password,
        email_confirm: true,
        user_metadata: {
          name,
          phone,
          account_type: "staff"
        }
      });

    if (createError || !staff.user) {
      return reply({
        error: createError?.message ?? "Staff account creation failed"
      }, 400);
    }

    const { error: insertError } = await admin
      .from("store_members")
      .insert({
        store_id: membership.store_id,
        user_id: staff.user.id,
        role: "employee"
      });

    if (insertError) {
      await admin.auth.admin.deleteUser(staff.user.id);
      return reply({ error: "Staff membership creation failed" }, 500);
    }

    return reply({
      success: true,
      message: "Staff account created successfully",
      staff_id: staff.user.id,
      name,
      phone
    });

  } catch (_error) {
    return reply({ error: "Server error" }, 500);
  }
});
