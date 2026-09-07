import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getOwnerSession } from '@/app/owner-auth';
import {
  listOwnerMessages,
  listPlayerMessages,
  sendBookingMessage,
} from '@/lib/bookings';

export async function GET() {
  const ownerSession = await getOwnerSession();
  if (ownerSession)
    return Response.json({ messages: await listOwnerMessages(), owner: true });
  const user = await getChatGPTUser();
  if (!user)
    return Response.json({ error: 'Sign in is required.' }, { status: 401 });
  return Response.json({
    messages: await listPlayerMessages(user.userId),
    owner: false,
  });
}

export async function POST(request: Request) {
  const ownerSession = await getOwnerSession(),
    user = ownerSession ? null : await getChatGPTUser();
  if (!ownerSession && !user)
    return Response.json({ error: 'Sign in is required.' }, { status: 401 });
  const body = (await request.json().catch(() => null)) as {
    bookingId?: string;
    body?: string;
  } | null;
  const message = body?.body?.trim();
  if (!body?.bookingId || !message || message.length > 500)
    return Response.json(
      { error: 'Write a message up to 500 characters.' },
      { status: 400 },
    );
  try {
    return Response.json(
      await sendBookingMessage({
        bookingId: body.bookingId,
        sender: ownerSession ? 'owner' : 'customer',
        senderName: ownerSession ? 'Joma' : user?.displayName,
        body: message,
        playerId: user?.userId,
      }),
      { status: 201 },
    );
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : 'Unable to send message.',
      },
      { status: 404 },
    );
  }
}
