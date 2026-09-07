import { getOwnerSession } from '@/app/owner-auth';
import {
  createTournament,
  listOwnerTournaments,
  publishTournament,
  removeTournament,
  updatePublishedTournament,
  updateTournamentMatch,
} from '@/lib/tournaments';
export async function GET() {
  if (!(await getOwnerSession()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  return Response.json(await listOwnerTournaments());
}
export async function POST(request: Request) {
  if (!(await getOwnerSession()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  const body = (await request.json().catch(() => null)) as any;
  if (
    !body?.title?.trim() ||
    !body?.division?.trim() ||
    !body?.description?.trim() ||
    !['one_day', 'scheduled'].includes(body.tournamentType) ||
    !['singles', 'doubles'].includes(body.playFormat) ||
    !Number.isInteger(body.maxEntries) ||
    body.maxEntries < 2 ||
    !Number.isInteger(body.registrationCentavos) ||
    body.registrationCentavos < 0 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(body.startDate ?? '') ||
    !/^\d{2}:\d{2}$/.test(body.startTime ?? '') ||
    !Number.isInteger(body.durationHours) ||
    body.durationHours < 1 ||
    !Number.isInteger(body.courtsUsed) ||
    body.courtsUsed < 1 ||
    !Array.isArray(body.courtNumbers) ||
    body.courtNumbers.length !== body.courtsUsed
  )
    return Response.json(
      {
        error:
          'Complete all required tournament details, including the courts to reserve.',
      },
      { status: 400 },
    );
  try {
    return Response.json(await createTournament(body), { status: 201 });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : 'Unable to save tournament.',
      },
      { status: 409 },
    );
  }
}
export async function PATCH(request: Request) {
  if (!(await getOwnerSession()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  const body = (await request.json().catch(() => null)) as {
    id?: string;
    action?: string;
  } | null;
  if (!body?.id || body.action !== 'publish')
    return Response.json(
      { error: 'Invalid tournament update.' },
      { status: 400 },
    );
  try {
    return Response.json(await publishTournament(body.id));
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Unable to publish.' },
      { status: 404 },
    );
  }
}
export async function PUT(request: Request) {
  if (!(await getOwnerSession()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  const body = (await request.json().catch(() => null)) as any;
  if (!body?.id)
    return Response.json({ error: 'Tournament is required.' }, { status: 400 });
  try {
    if (body.action === 'match_result')
      return Response.json(
        await updateTournamentMatch({
          tournamentId: body.id,
          matchId: body.matchId,
          participantId: body.participantId,
          result: body.result,
        }),
      );
    return Response.json(await updatePublishedTournament(body.id, body));
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Unable to update tournament.',
      },
      { status: 409 },
    );
  }
}
export async function DELETE(request: Request) {
  if (!(await getOwnerSession()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  const body = (await request.json().catch(() => null)) as {
    id?: string;
  } | null;
  if (!body?.id)
    return Response.json({ error: 'Tournament is required.' }, { status: 400 });
  try {
    return Response.json(await removeTournament(body.id));
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Unable to remove tournament.',
      },
      { status: 409 },
    );
  }
}
