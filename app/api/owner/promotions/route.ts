import { getOwnerSession } from '@/app/owner-auth';
import { listPromotions, removePromotion, savePromotion } from '@/lib/bookings';

export async function GET() {
  if (!(await getOwnerSession()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  return Response.json({ promotions: await listPromotions() });
}

async function readPromotion(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    id?: string;
    name?: string;
    description?: string;
    percentage?: number;
    usageLimit?: number;
    expiryDate?: string;
    code?: string;
    oncePerCustomer?: boolean;
    onlineOnly?: boolean;
    audience?: string;
  } | null;
  const input = {
    id: body?.id,
    name: body?.name?.trim() ?? '',
    description: body?.description?.trim() ?? '',
    percentage: Number(body?.percentage),
    usageLimit: Number(body?.usageLimit),
    expiryDate: body?.expiryDate ?? '',
    code: body?.code?.trim().toUpperCase() ?? '',
    oncePerCustomer: Boolean(body?.oncePerCustomer),
    onlineOnly: Boolean(body?.onlineOnly),
    audience:
      body?.audience === 'new_registration'
        ? ('new_registration' as const)
        : ('all_users' as const),
  };
  if (
    !input.name ||
    input.name.length > 80 ||
    !input.description ||
    input.description.length > 300 ||
    !Number.isInteger(input.percentage) ||
    input.percentage < 1 ||
    input.percentage > 100 ||
    !Number.isInteger(input.usageLimit) ||
    input.usageLimit < 1 ||
    input.usageLimit > 100000 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(input.expiryDate) ||
    !/^[A-Z0-9-]{4,24}$/.test(input.code)
  )
    throw new Error(
      'Complete all promotion details and generate a valid code.',
    );
  return input;
}

export async function POST(request: Request) {
  if (!(await getOwnerSession()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  try {
    return Response.json({
      promotion: await savePromotion(await readPromotion(request)),
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : 'Unable to save promotion.',
      },
      { status: 400 },
    );
  }
}

export async function PUT(request: Request) {
  return POST(request);
}

export async function DELETE(request: Request) {
  if (!(await getOwnerSession()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  const body = (await request.json().catch(() => null)) as {
    id?: string;
  } | null;
  if (!body?.id)
    return Response.json({ error: 'Promotion is required.' }, { status: 400 });
  try {
    return Response.json(await removePromotion(body.id));
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Unable to remove promotion.',
      },
      { status: 404 },
    );
  }
}
