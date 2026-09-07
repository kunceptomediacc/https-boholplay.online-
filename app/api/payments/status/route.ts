import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import {
  listPendingPlayerPayments,
  markBookingPaidFromPayMongo,
} from '@/lib/bookings';

type PayMongoResource = {
  id?: string;
  attributes?: {
    status?: string;
    amount?: number;
    payments?: PayMongoResource[];
  };
};
type CheckoutResponse = {
  data?: {
    attributes?: {
      status?: string;
      payments?: PayMongoResource[];
      payment_intent?: PayMongoResource;
    };
  };
};

export async function POST() {
  const user = await getChatGPTUser();
  if (!user)
    return Response.json(
      { error: 'Sign in before checking payment.' },
      { status: 401 },
    );
  const secret = env.PAYMONGO_SECRET_KEY;
  if (!secret?.startsWith('sk_test_'))
    return Response.json(
      { error: 'PayMongo test mode is not configured.' },
      { status: 503 },
    );
  const pending = await listPendingPlayerPayments(user.userId);
  let updated = 0;
  for (const transaction of pending) {
    const response = await fetch(
      `https://api.paymongo.com/v1/checkout_sessions/${encodeURIComponent(transaction.providerSessionId)}`,
      {
        headers: {
          Authorization: `Basic ${btoa(`${secret}:`)}`,
          Accept: 'application/json',
        },
      },
    );
    if (!response.ok) continue;
    const payload = (await response.json()) as CheckoutResponse;
    const attributes = payload.data?.attributes,
      intent = attributes?.payment_intent;
    const payments = attributes?.payments ?? intent?.attributes?.payments ?? [];
    const payment =
      payments.find((item) => item.attributes?.status === 'paid') ??
      payments[0];
    const succeeded =
      attributes?.status === 'paid' ||
      intent?.attributes?.status === 'succeeded' ||
      payment?.attributes?.status === 'paid';
    if (!succeeded) continue;
    await markBookingPaidFromPayMongo({
      bookingId: transaction.bookingId,
      providerPaymentId:
        payment?.id ?? intent?.id ?? transaction.providerSessionId,
      amountCentavos: transaction.amountCentavos,
      livemode: false,
    });
    updated++;
  }
  return Response.json({ updated });
}
