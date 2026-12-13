/**
 * Creates or updates the fictional demo accounts in Supabase Auth (owner: P2).
 *
 *   node --env-file=.env.local scripts/create-demo-accounts.mjs
 *
 * - one account per creator: `<handle without @>@example.com`, role `creator`
 * - one admin per agency: `admin.<first word of the slug>@example.com`, role `agency_admin`
 * - `superadmin@example.com`, role `super_admin`
 * - one brand per seeded campaign: `brand.<first word of the brand>@example.com`, role `brand`, with the
 *   campaign in `campaign_ids` (the brand accepts creators and clips only there)
 *
 * The role lives in `app_metadata`, which only the service role can write, so a user cannot promote
 * themselves. Every account gets DEMO_ACCOUNT_PASSWORD and a confirmed email, so no email is ever sent.
 * Safe to run again: existing accounts get the current role, ids and password.
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.DEMO_ACCOUNT_PASSWORD;
if (!url || !serviceKey || !password) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and DEMO_ACCOUNT_PASSWORD in .env.local.");
  process.exit(1);
}

const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const [agencies, creators, campaigns] = await Promise.all([
  db.from("agencies").select("id, slug").order("slug"),
  db.from("creators").select("id, agency_id, handle").order("handle"),
  db.from("campaigns").select("id, agency_id, brand_name").order("brand_name"),
]);
if (agencies.error || creators.error || campaigns.error) throw agencies.error ?? creators.error ?? campaigns.error;
// Seeded demo campaigns have fixed ids d0000000-…; briefs analysed live get random ids and no brand account.
const seededCampaigns = campaigns.data.filter((c) => c.id.startsWith("d0000000-"));

const emailLocal = (text) => text.toLowerCase().replace(/^@/, "").replace(/[^a-z0-9._-]/g, "");

const wanted = [
  { email: "superadmin@example.com", app_metadata: { role: "super_admin" } },
  ...agencies.data.map((a) => ({
    email: `admin.${emailLocal(a.slug.split("-")[0])}@example.com`,
    app_metadata: { role: "agency_admin", agency_id: a.id },
  })),
  ...seededCampaigns.map((c) => ({
    email: `brand.${emailLocal(c.brand_name.split(" ")[0])}@example.com`,
    app_metadata: { role: "brand", agency_id: c.agency_id, campaign_ids: [c.id] },
  })),
  ...creators.data.map((c) => ({
    email: `${emailLocal(c.handle)}@example.com`,
    app_metadata: { role: "creator", agency_id: c.agency_id, creator_id: c.id },
  })),
];

const duplicates = wanted.map((w) => w.email).filter((e, i, all) => all.indexOf(e) !== i);
if (duplicates.length) throw new Error(`Two accounts would share an email: ${duplicates.join(", ")}`);

const { data: listed, error: listError } = await db.auth.admin.listUsers({ perPage: 1000 });
if (listError) throw listError;
const existing = new Map(listed.users.map((u) => [u.email, u.id]));

let created = 0;
let updated = 0;
for (const account of wanted) {
  const id = existing.get(account.email);
  const { error } = id
    ? await db.auth.admin.updateUserById(id, { password, app_metadata: account.app_metadata })
    : await db.auth.admin.createUser({ email: account.email, password, email_confirm: true, app_metadata: account.app_metadata });
  if (error) throw new Error(`${account.email}: ${error.message}`);
  if (id) updated += 1;
  else created += 1;
}

const roles = wanted.reduce((acc, w) => ({ ...acc, [w.app_metadata.role]: (acc[w.app_metadata.role] ?? 0) + 1 }), {});
console.log(`accounts: ${created} created, ${updated} updated |`, JSON.stringify(roles));
