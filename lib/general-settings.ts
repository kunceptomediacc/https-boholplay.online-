import { env } from 'cloudflare:workers';

async function ensure() {
  await env.DB.batch([
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS general_settings (venue_id TEXT PRIMARY KEY,logo_data TEXT,primary_color TEXT NOT NULL DEFAULT '#17332d',accent_color TEXT NOT NULL DEFAULT '#dff36a',color_style TEXT NOT NULL DEFAULT 'court_green',auto_refresh_seconds INTEGER NOT NULL DEFAULT 30,facebook_connected INTEGER NOT NULL DEFAULT 0,paymongo_connected INTEGER NOT NULL DEFAULT 0,paymongo_public_key TEXT,webhook_url TEXT,license_status TEXT NOT NULL DEFAULT 'demo',license_key TEXT,updated_at TEXT NOT NULL)",
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS support_reports (id TEXT PRIMARY KEY,venue_id TEXT NOT NULL,category TEXT NOT NULL,subject TEXT NOT NULL,description TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'submitted',created_at TEXT NOT NULL)",
    ),
  ]);
  await env.DB.prepare(
    "INSERT OR IGNORE INTO general_settings (venue_id,updated_at) VALUES ('tagbilaran-pilot',?)",
  )
    .bind(new Date().toISOString())
    .run();
}

export async function getGeneralSettings() {
  await ensure();
  return env.DB.prepare(
    "SELECT logo_data AS logoData,primary_color AS primaryColor,accent_color AS accentColor,color_style AS colorStyle,auto_refresh_seconds AS autoRefreshSeconds,facebook_connected AS facebookConnected,paymongo_connected AS paymongoConnected,paymongo_public_key AS paymongoPublicKey,webhook_url AS webhookUrl,license_status AS licenseStatus,license_key AS licenseKey FROM general_settings WHERE venue_id='tagbilaran-pilot'",
  ).first();
}

export async function saveGeneralSettings(input: any) {
  await ensure();
  await env.DB.prepare(
    "UPDATE general_settings SET logo_data=?,primary_color=?,accent_color=?,color_style=?,auto_refresh_seconds=?,facebook_connected=?,paymongo_connected=?,paymongo_public_key=?,webhook_url=?,license_status=?,license_key=?,updated_at=? WHERE venue_id='tagbilaran-pilot'",
  )
    .bind(
      input.logoData || null,
      input.primaryColor,
      input.accentColor,
      input.colorStyle,
      input.autoRefreshSeconds,
      input.facebookConnected ? 1 : 0,
      input.paymongoConnected ? 1 : 0,
      input.paymongoPublicKey || null,
      input.webhookUrl || null,
      input.licenseStatus || 'demo',
      input.licenseKey || null,
      new Date().toISOString(),
    )
    .run();
  return getGeneralSettings();
}

export async function submitSupportReport(input: {
  category: string;
  subject: string;
  description: string;
}) {
  await ensure();
  const id = `RPT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  await env.DB.prepare(
    "INSERT INTO support_reports (id,venue_id,category,subject,description,status,created_at) VALUES (?,'tagbilaran-pilot',?,?,?,'submitted',?)",
  )
    .bind(
      id,
      input.category,
      input.subject,
      input.description,
      new Date().toISOString(),
    )
    .run();
  return { id, status: 'submitted' };
}
