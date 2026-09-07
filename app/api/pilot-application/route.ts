import { env } from 'cloudflare:workers';

const text = (value: unknown, max = 300) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[character]!);

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || body.website) return Response.json({ ok: true });

  const application = {
    name: text(body.name, 100), email: text(body.email, 150), phone: text(body.phone, 40),
    location: text(body.location, 180), owner: text(body.owner, 60), courts: Number(body.courts),
    testedDemo: body.testedDemo === 'yes' ? 'Yes' : 'No', feedback: text(body.feedback, 1500),
  };
  if (!application.name || !/^\S+@\S+\.\S+$/.test(application.email) || !application.phone || !application.location || !application.owner || !Number.isInteger(application.courts) || application.courts < 1 || application.courts > 100) {
    return Response.json({ error: 'Please complete all required venue details.' }, { status: 400 });
  }

  const apiKey = env.RESEND_API_KEY;
  if (!apiKey) return Response.json({ error: 'Direct email delivery is not configured yet.' }, { status: 503 });

  const rows = [
    ['Name', application.name], ['Email', application.email], ['Phone', application.phone],
    ['Location', application.location], ['Owner or representative', application.owner],
    ['Number of courts', String(application.courts)], ['Checked the demo', application.testedDemo],
    ['Demo feedback', application.feedback || 'No feedback provided'],
  ];
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'BoholPlay <onboarding@resend.dev>',
      to: ['jomaechavez@gmail.com'],
      reply_to: application.email,
      subject: 'Boholplay Client Prospect',
      html: `<div style="font-family:Arial,sans-serif;max-width:620px;color:#143b32"><h1>New BoholPlay pilot prospect</h1><p>A venue submitted the 30-day pilot form.</p><table style="width:100%;border-collapse:collapse">${rows.map(([label, value]) => `<tr><th style="padding:10px;text-align:left;border-bottom:1px solid #ddd;width:38%">${escapeHtml(label)}</th><td style="padding:10px;border-bottom:1px solid #ddd">${escapeHtml(value)}</td></tr>`).join('')}</table><p style="margin-top:22px">Reply directly to this email to contact ${escapeHtml(application.name)}.</p></div>`,
    }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null) as { message?: string } | null;
    console.error('Resend delivery failed', response.status, result?.message);
    return Response.json({ error: 'We could not send your application. Please try again.' }, { status: 502 });
  }
  return Response.json({ ok: true });
}
