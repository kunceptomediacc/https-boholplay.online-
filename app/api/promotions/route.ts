import { getChatGPTUser } from '@/app/chatgpt-auth';
import { validatePromotion } from '@/lib/bookings';

export async function GET(request: Request) {
  const user = await getChatGPTUser();
  if (!user)
    return Response.json({ error: 'Sign in is required.' }, { status: 401 });
  const url = new URL(request.url),
    code = url.searchParams.get('code')?.trim() ?? '',
    payment =
      url.searchParams.get('payment') === 'online'
        ? ('online' as const)
        : ('counter' as const);
  if (!code)
    return Response.json({ error: 'Enter a promotion code.' }, { status: 400 });
  const promotion = await validatePromotion(code, user.userId, payment);
  if (!promotion)
    return Response.json(
      {
        error:
          'Promo code has already been used, expired, restricted, or reached its limit.',
      },
      { status: 404 },
    );
  return Response.json({ promotion });
}
