import { createClient } from "npm:@supabase/supabase-js@2.106.1";

const origin = Deno.env.get("APP_ORIGIN");
const url = Deno.env.get("SUPABASE_URL")!;
const service = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(async req => {
  if (!origin || req.headers.get("Origin") !== origin) return new Response(null, { status: 403 });
  const headers = { "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" };
  const reply = (status: number, message: string) => new Response(JSON.stringify({ message }), { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return reply(405, "Use POST.");
  const token = req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return reply(401, "Sign in again.");
  const { data, error } = await service.auth.getUser(token);
  if (error || !data.user) return reply(401, "Sign in again.");
  const input = await req.json().catch(() => null);
  const email = typeof input?.email === "string" ? input.email.trim().toLowerCase() : "";
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  if (!email || email.length > 254 || !name || name.length > 120) return reply(400, "Check the name and email.");
  const approved = await service.rpc("prepare_student_invitation", {
    p_actor: data.user.id, p_email: email, p_name: name,
  });
  if (approved.error) return reply(403, "Check your admin access, college domain, and whether the account already exists.");
  const invite = await service.auth.admin.inviteUserByEmail(email, { redirectTo: origin + "/activate" });
  if (invite.error) return reply(409, "Email delivery could not be confirmed. Check the invitation status before retrying.");
  return reply(200, "Invitation sent.");
});
