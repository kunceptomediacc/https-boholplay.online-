import { getChatGPTUser } from '@/app/chatgpt-auth';
import { saveBookingReview } from '@/lib/bookings';

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user)
    return Response.json(
      { error: 'Sign in before leaving a review.' },
      { status: 401 },
    );
  const body = (await request.json().catch(() => null)) as {
    bookingId?: string;
    rating?: number;
    comment?: string;
  } | null;
  if (
    !body?.bookingId ||
    !Number.isInteger(body.rating) ||
    typeof body.comment !== 'string' ||
    body.comment.trim().length > 500
  )
    return Response.json(
      { error: 'Choose a rating and write up to 500 characters.' },
      { status: 400 },
    );
  try {
    return Response.json(
      await saveBookingReview({
        bookingId: body.bookingId,
        playerId: user.userId,
        rating: body.rating!,
        comment: body.comment.trim(),
      }),
    );
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : 'Unable to save review.',
      },
      { status: 409 },
    );
  }
}
