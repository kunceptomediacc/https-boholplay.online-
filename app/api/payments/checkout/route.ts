import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPayablePlayerBooking, savePaymentCheckout } from '@/lib/bookings';

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user)
    return Response.json({ error: 'Sign in before paying.' }, { status: 401 });
  const secret = env.PAYMONGO_SECRET_KEY;
  if (!secret?.startsWith('sk_test_'))
    return Response.json(
      { error: 'PayMongo test mode is not configured.' },
      { status: 503 },
    );
  const body = (await request.json().catch(() => ({}))) as {
    bookingId?: string;
  };
  const booking = body.bookingId
    ? await getPayablePlayerBooking(body.bookingId, user.userId)
    : null;
  if (!booking)
    return Response.json({ error: 'Booking was not found.' }, { status: 404 });
  if (booking.paymentStatus === 'paid')
    return Response.json(
      { error: 'This booking is already paid.' },
      { status: 409 },
    );
  if (!['confirmed', 'checked_in'].includes(booking.status))
    return Response.json(
      { error: 'Only active bookings can be paid online.' },
      { status: 409 },
    );
  const origin = new URL(request.url).origin;
  const response = await fetch(
    'https://api.paymongo.com/v1/checkout_sessions',
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${btoa(`${secret}:`)}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        data: {
          attributes: {
            billing: { email: user.email, name: user.displayName },
            cancel_url: `${origin}/demo?payment=cancelled#my-bookings`,
            success_url: `${origin}/demo?payment=success#my-bookings`,
            description: `BoholPlay reservation ${booking.id}`,
            line_items: [
              {
                amount: booking.totalCentavos,
                currency: 'PHP',
                name: `Court ${booking.courtNumber ?? ''} reservation`.trim(),
                quantity: 1,
                description: `${booking.bookingDate} at ${booking.startTime} · ${booking.durationHours} hour${booking.durationHours === 1 ? '' : 's'}`,
              },
            ],
            payment_method_types: ['card', 'gcash', 'paymaya'],
            reference_number: booking.id,
            metadata: { booking_id: booking.id },
            send_email_receipt: false,
            show_description: true,
            show_line_items: true,
          },
        },
      }),
    },
  );
  const payload = (await response.json().catch(() => null)) as {
    data?: {
      id?: string;
      attributes?: { checkout_url?: string; livemode?: boolean };
    };
    errors?: Array<{ detail?: string }>;
  } | null;
  const sessionId = payload?.data?.id,
    checkoutUrl = payload?.data?.attributes?.checkout_url;
  if (!response.ok || !sessionId || !checkoutUrl)
    return Response.json(
      {
        error:
          payload?.errors?.[0]?.detail ?? 'PayMongo could not start checkout.',
      },
      { status: 502 },
    );
  await savePaymentCheckout({
    bookingId: booking.id,
    providerSessionId: sessionId,
    amountCentavos: booking.totalCentavos,
    checkoutUrl,
    livemode: Boolean(payload?.data?.attributes?.livemode),
  });
  return Response.json({ checkoutUrl, testMode: true });
}
