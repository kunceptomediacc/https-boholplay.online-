import { getOwnerSession } from '@/app/owner-auth';
import {
  getGeneralSettings,
  saveGeneralSettings,
  submitSupportReport,
} from '@/lib/general-settings';

export async function GET() {
  if (!(await getOwnerSession()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  return Response.json({ settings: await getGeneralSettings() });
}

export async function PUT(request: Request) {
  if (!(await getOwnerSession()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  const body = (await request.json().catch(() => null)) as any;
  if (
    !body ||
    !/^#[0-9a-f]{6}$/i.test(body.primaryColor ?? '') ||
    !/^#[0-9a-f]{6}$/i.test(body.accentColor ?? '') ||
    ![0, 15, 30, 60, 120].includes(body.autoRefreshSeconds) ||
    (body.logoData && body.logoData.length > 280000)
  )
    return Response.json(
      { error: 'Check the branding settings. Logos must be under 200 KB.' },
      { status: 400 },
    );
  return Response.json({ settings: await saveGeneralSettings(body) });
}

export async function POST(request: Request) {
  if (!(await getOwnerSession()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  const body = (await request.json().catch(() => null)) as any;
  if (!body?.category || !body?.subject?.trim() || !body?.description?.trim())
    return Response.json(
      { error: 'Complete the report details.' },
      { status: 400 },
    );
  return Response.json(await submitSupportReport(body), { status: 201 });
}
