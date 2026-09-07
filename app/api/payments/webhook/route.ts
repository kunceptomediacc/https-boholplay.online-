import { env } from 'cloudflare:workers';
import { markBookingPaidFromPayMongo } from '@/lib/bookings';

function parseSignature(value: string) {
  return Object.fromEntries(
    value.split(',').map((part) => part.trim().split('=', 2)),
  );
}
function hex(bytes: ArrayBuffer) {
  return [...new Uint8Array(bytes)]
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('');
}
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++)
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

export async function POST(request: Request) {
  const raw = await request.text(),
    header = request.headers.get('paymongo-signature') ?? '';
  const signature = parseSignature(header),
    secret = env.PAYMONGO_WEBHOOK_SECRET;
  if (!secret || !signature.t || !signature.te)
    return Response.json(
      { error: 'Webhook signature is not configured.' },
      { status: 401 },
    );
  if (Math.abs(Date.now() / 1000 - Number(signature.t)) > 300)
    return Response.json({ error: 'Expired webhook.' }, { status: 401 });
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const expected = hex(
    await crypto.subtle.sign(
      'HMAC',
      key,
      new TextEncoder().encode(`${signature.t}.${raw}`),
    ),
  );
  if (!same(expected, signature.te))
    return Response.json(
      { error: 'Invalid webhook signature.' },
      { status: 401 },
    );
  const event = JSON.parse(raw) as {
    data?: {
      attributes?: {
        type?: string;
        livemode?: boolean;
        data?: {
          id?: string;
          attributes?: {
            amount?: number;
            metadata?: { booking_id?: string };
            external_reference_number?: string;
          };
        };
      };
    };
  };
  const attributes = event.data?.attributes,
    payment = attributes?.data;
  const bookingId =
    payment?.attributes?.metadata?.booking_id ??
    payment?.attributes?.external_reference_number;
  if (
    attributes?.type === 'payment.paid' &&
    payment?.id &&
    bookingId &&
    payment.attributes.amount
  ) {
    await markBookingPaidFromPayMongo({
      bookingId,
      providerPaymentId: payment.id,
      amountCentavos: payment.attributes.amount,
      livemode: Boolean(attributes.livemode),
    });
  }
  return Response.json({ received: true });
}
