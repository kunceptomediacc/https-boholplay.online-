import { env } from 'cloudflare:workers';
import { getVenueSettings } from '@/lib/bookings';

const venueId = 'tagbilaran-pilot';

async function ensure() {
  await env.DB.batch([
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS tournaments (id TEXT PRIMARY KEY,title TEXT NOT NULL,division TEXT NOT NULL,description TEXT NOT NULL,tournament_type TEXT NOT NULL,play_format TEXT NOT NULL,max_entries INTEGER NOT NULL,registration_centavos INTEGER NOT NULL,first_prize_centavos INTEGER NOT NULL DEFAULT 0,second_prize_centavos INTEGER NOT NULL DEFAULT 0,third_prize_centavos INTEGER NOT NULL DEFAULT 0,start_date TEXT NOT NULL,start_time TEXT NOT NULL,duration_hours INTEGER NOT NULL,schedule_mode TEXT NOT NULL,custom_dates TEXT,courts_used INTEGER NOT NULL DEFAULT 1,court_numbers TEXT,assigned_court_numbers TEXT,bracket_state TEXT,status TEXT NOT NULL DEFAULT 'draft',created_at TEXT NOT NULL,updated_at TEXT NOT NULL)",
    ),
    env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS tournament_registrations (id TEXT PRIMARY KEY,tournament_id TEXT NOT NULL,user_id TEXT NOT NULL,email TEXT NOT NULL,player_name TEXT NOT NULL,team_name TEXT,partner_name TEXT,created_at TEXT NOT NULL,UNIQUE(tournament_id,user_id))',
    ),
  ]);
  const columns = (
    await env.DB.prepare("PRAGMA table_info('tournaments')").all<{
      name: string;
    }>()
  ).results;
  if (!columns.some((column) => column.name === 'courts_used'))
    await env.DB.prepare(
      'ALTER TABLE tournaments ADD COLUMN courts_used INTEGER NOT NULL DEFAULT 1',
    ).run();
  if (!columns.some((column) => column.name === 'court_numbers'))
    await env.DB.prepare(
      'ALTER TABLE tournaments ADD COLUMN court_numbers TEXT',
    ).run();
  if (!columns.some((column) => column.name === 'assigned_court_numbers'))
    await env.DB.prepare(
      'ALTER TABLE tournaments ADD COLUMN assigned_court_numbers TEXT',
    ).run();
  if (!columns.some((column) => column.name === 'bracket_state'))
    await env.DB.prepare(
      'ALTER TABLE tournaments ADD COLUMN bracket_state TEXT',
    ).run();
}

type BracketMatch = {
  id: string;
  round: 'elimination' | 'semifinal' | 'final';
  label: string;
  topId: string | null;
  topName: string;
  bottomId: string | null;
  bottomName: string;
  winnerId: string | null;
  result: string | null;
};

async function syncBracket(tournamentId: string) {
  const tournament = await env.DB.prepare(
    'SELECT bracket_state AS bracketState FROM tournaments WHERE id=?',
  )
    .bind(tournamentId)
    .first<{ bracketState: string | null }>();
  const current = tournament?.bracketState
    ? (JSON.parse(tournament.bracketState) as BracketMatch[])
    : [];
  if (current.some((match) => match.winnerId)) return current;
  const entries = (
    await env.DB.prepare(
      'SELECT id,COALESCE(team_name,player_name) AS name FROM tournament_registrations WHERE tournament_id=? ORDER BY created_at',
    )
      .bind(tournamentId)
      .all<{ id: string; name: string }>()
  ).results;
  if (entries.length < 2) return current;
  const match = (
    id: string,
    round: BracketMatch['round'],
    label: string,
    top?: { id: string; name: string },
    bottom?: { id: string; name: string },
  ): BracketMatch => ({
    id,
    round,
    label,
    topId: top?.id ?? null,
    topName: top?.name ?? 'Winner to be decided',
    bottomId: bottom?.id ?? null,
    bottomName: bottom?.name ?? 'Winner to be decided',
    winnerId: null,
    result: null,
  });
  let next: BracketMatch[];
  if (entries.length >= 8) {
    next = [
      match('E1', 'elimination', 'Match 1', entries[0], entries[7]),
      match('E2', 'elimination', 'Match 2', entries[3], entries[4]),
      match('E3', 'elimination', 'Match 3', entries[2], entries[5]),
      match('E4', 'elimination', 'Match 4', entries[1], entries[6]),
      match('S1', 'semifinal', 'Semifinal 1'),
      match('S2', 'semifinal', 'Semifinal 2'),
      match('F1', 'final', 'Championship'),
    ];
  } else {
    const opening = entries.slice(0, 4);
    next = [
      match('S1', 'semifinal', 'Semifinal 1', opening[0], opening[3]),
      match('S2', 'semifinal', 'Semifinal 2', opening[1], opening[2]),
      match('F1', 'final', 'Championship'),
    ];
  }
  await env.DB.prepare(
    'UPDATE tournaments SET bracket_state=?,updated_at=? WHERE id=?',
  )
    .bind(JSON.stringify(next), new Date().toISOString(), tournamentId)
    .run();
  return next;
}
export async function listOwnerTournaments() {
  await ensure();
  const tournaments = (
    await env.DB.prepare(
      'SELECT t.*,COUNT(r.id) AS registrationCount FROM tournaments t LEFT JOIN tournament_registrations r ON r.tournament_id=t.id GROUP BY t.id ORDER BY t.start_date DESC',
    ).all()
  ).results as any[];
  for (const tournament of tournaments) {
    if (tournament.status === 'published')
      tournament.matches = await syncBracket(tournament.id);
  }
  const registrations = (
    await env.DB.prepare(
      'SELECT * FROM tournament_registrations ORDER BY created_at',
    ).all()
  ).results;
  return { tournaments, registrations };
}
export async function listPublishedTournaments(userId?: string) {
  await ensure();
  const tournaments = (
    await env.DB.prepare(
      "SELECT t.*,COUNT(r.id) AS registrationCount FROM tournaments t LEFT JOIN tournament_registrations r ON r.tournament_id=t.id WHERE t.status='published' GROUP BY t.id ORDER BY t.start_date,t.start_time",
    ).all()
  ).results as any[];
  for (const tournament of tournaments) {
    tournament.matches = await syncBracket(tournament.id);
    tournament.bracket_state = JSON.stringify(tournament.matches);
  }
  if (!userId) return { tournaments, registeredIds: [], myEntries: [] };
  const allRegistrations = (
    await env.DB.prepare(
      "SELECT r.* FROM tournament_registrations r JOIN tournaments t ON t.id=r.tournament_id WHERE t.status='published' ORDER BY r.tournament_id,r.created_at",
    ).all()
  ).results as any[];
  const mine = allRegistrations.filter((entry) => entry.user_id === userId);
  const myEntries = mine.map((entry) => {
    const tournament = tournaments.find(
        (item) => item.id === entry.tournament_id,
      ),
      entrants = allRegistrations.filter(
        (item) => item.tournament_id === entry.tournament_id,
      ),
      playerIndex = entrants.findIndex((item) => item.id === entry.id),
      opponentIndex = playerIndex % 2 === 0 ? playerIndex + 1 : playerIndex - 1,
      opponent = entrants[opponentIndex],
      matches = (
        tournament?.bracket_state ? JSON.parse(tournament.bracket_state) : []
      ) as BracketMatch[],
      nextMatch = matches.find(
        (match) =>
          !match.winnerId &&
          (match.topId === entry.id || match.bottomId === entry.id),
      ),
      wins = matches.filter((match) => match.winnerId === entry.id).length,
      losses = matches.filter(
        (match) =>
          match.winnerId &&
          match.winnerId !== entry.id &&
          (match.topId === entry.id || match.bottomId === entry.id),
      ).length,
      bracketOpponent = nextMatch
        ? nextMatch.topId === entry.id
          ? nextMatch.bottomName
          : nextMatch.topName
        : null;
    return {
      tournamentId: entry.tournament_id,
      title: tournament?.title ?? 'Tournament',
      division: tournament?.division ?? '',
      teamName: entry.team_name || entry.player_name,
      partnerName: entry.partner_name,
      startDate: tournament?.start_date,
      startTime: tournament?.start_time,
      nextOpponent:
        bracketOpponent ??
        (opponent
          ? opponent.team_name || opponent.player_name
          : 'To be announced'),
      matchNumber: nextMatch
        ? Number(nextMatch.id.slice(1))
        : Math.floor(playerIndex / 2) + 1,
      matchRound: nextMatch?.round ?? 'Waiting for next round',
      wins,
      losses,
    };
  });
  return {
    tournaments,
    registeredIds: mine.map((item) => item.tournament_id),
    myEntries,
  };
}
export async function createTournament(input: any) {
  await ensure();
  const id = `TRN-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    now = new Date().toISOString();
  await env.DB.prepare(
    "INSERT INTO tournaments (id,title,division,description,tournament_type,play_format,max_entries,registration_centavos,first_prize_centavos,second_prize_centavos,third_prize_centavos,start_date,start_time,duration_hours,schedule_mode,custom_dates,courts_used,court_numbers,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'draft',?,?)",
  )
    .bind(
      id,
      input.title,
      input.division,
      input.description,
      input.tournamentType,
      input.playFormat,
      input.maxEntries,
      input.registrationCentavos,
      input.firstPrizeCentavos ?? 0,
      input.secondPrizeCentavos ?? 0,
      input.thirdPrizeCentavos ?? 0,
      input.startDate,
      input.startTime,
      input.durationHours,
      input.scheduleMode,
      input.customDates ?? null,
      input.courtsUsed,
      JSON.stringify(input.courtNumbers ?? []),
      now,
      now,
    )
    .run();
  return { id, status: 'draft' };
}
export async function publishTournament(id: string) {
  await ensure();
  await getVenueSettings();
  const tournament = await env.DB.prepare(
    "SELECT * FROM tournaments WHERE id=? AND status='draft'",
  )
    .bind(id)
    .first<any>();
  if (!tournament) throw new Error('Tournament draft not found.');
  const venue = (await getVenueSettings()) as { courtCount: number } | null;
  const totalCourts = venue?.courtCount ?? 1,
    requested = (
      JSON.parse(tournament.court_numbers || '[]') as number[]
    ).filter((court) => court >= 1 && court <= totalCourts),
    courtOrder = [
      ...requested,
      ...Array.from({ length: totalCourts }, (_, index) => index + 1).filter(
        (court) => !requested.includes(court),
      ),
    ],
    start =
      Number(tournament.start_time.slice(0, 2)) * 60 +
      Number(tournament.start_time.slice(3, 5)),
    end = start + tournament.duration_hours * 60,
    customDates = String(tournament.custom_dates ?? '')
      .split(',')
      .map((date) => date.trim())
      .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)),
    dates = [...new Set([tournament.start_date, ...customDates])],
    assignments: { date: string; courts: number[] }[] = [];
  for (const date of dates) {
    const occupied = (
      await env.DB.prepare(
        "SELECT court_number AS courtNumber,start_time AS startTime,duration_hours AS durationHours FROM bookings WHERE venue_id=? AND booking_date=? AND status IN ('confirmed','checked_in') AND court_number IS NOT NULL",
      )
        .bind(venueId, date)
        .all<any>()
    ).results;
    const available = courtOrder.filter(
      (court) =>
        !occupied.some((booking) => {
          const bookingStart =
            Number(booking.startTime.slice(0, 2)) * 60 +
            Number(booking.startTime.slice(3, 5));
          return (
            booking.courtNumber === court &&
            bookingStart < end &&
            bookingStart + booking.durationHours * 60 > start
          );
        }),
    );
    if (available.length < tournament.courts_used)
      throw new Error(
        `Only ${available.length} court${available.length === 1 ? ' is' : 's are'} available on ${date} at that time. Change the schedule or number of courts.`,
      );
    assignments.push({
      date,
      courts: available.slice(0, tournament.courts_used),
    });
  }
  const now = new Date().toISOString(),
    group = crypto.randomUUID().slice(0, 8).toUpperCase();
  await env.DB.batch(
    assignments.flatMap((assignment) =>
      assignment.courts.map((court) =>
        env.DB.prepare(
          "INSERT INTO bookings (id,venue_id,player_id,player_name,player_email,booking_date,start_time,duration_hours,total_centavos,court_number,status,payment_method,payment_status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,'confirmed','tournament','paid',?,?)",
        ).bind(
          `TR-${group}-${assignment.date}-${court}`,
          venueId,
          `tournament:${id}`,
          tournament.title,
          'Tournament event',
          assignment.date,
          tournament.start_time,
          tournament.duration_hours,
          0,
          court,
          now,
          now,
        ),
      ),
    ),
  );
  const assignedCourts = [
    ...new Set(assignments.flatMap((assignment) => assignment.courts)),
  ];
  await env.DB.prepare(
    "UPDATE tournaments SET status='published',assigned_court_numbers=?,updated_at=? WHERE id=? AND status='draft'",
  )
    .bind(JSON.stringify(assignedCourts), now, id)
    .run();
  return { id, status: 'published', assignedCourts };
}
export async function registerTournament(input: {
  tournamentId: string;
  userId: string;
  email: string;
  playerName: string;
  teamName?: string;
  partnerName?: string;
}) {
  await ensure();
  const tournament = await env.DB.prepare(
    'SELECT play_format AS playFormat,max_entries AS maxEntries,status,(SELECT COUNT(*) FROM tournament_registrations WHERE tournament_id=tournaments.id) AS count FROM tournaments WHERE id=?',
  )
    .bind(input.tournamentId)
    .first<any>();
  if (!tournament || tournament.status !== 'published')
    throw new Error('Tournament is not open.');
  if (tournament.count >= tournament.maxEntries)
    throw new Error('Tournament registration is full.');
  if (
    tournament.playFormat === 'doubles' &&
    (!input.teamName?.trim() || !input.partnerName?.trim())
  )
    throw new Error('Team and partner names are required for doubles.');
  await env.DB.prepare(
    'INSERT INTO tournament_registrations (id,tournament_id,user_id,email,player_name,team_name,partner_name,created_at) VALUES (?,?,?,?,?,?,?,?)',
  )
    .bind(
      `REG-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      input.tournamentId,
      input.userId,
      input.email,
      input.playerName.trim(),
      input.teamName?.trim() ?? null,
      input.partnerName?.trim() ?? null,
      new Date().toISOString(),
    )
    .run();
  await env.DB.prepare(
    'UPDATE tournaments SET bracket_state=NULL,updated_at=? WHERE id=?',
  )
    .bind(new Date().toISOString(), input.tournamentId)
    .run();
  return { ok: true };
}

export async function updateTournamentMatch(input: {
  tournamentId: string;
  matchId: string;
  participantId: string;
  result: 'winner' | 'default' | 'disqualified';
}) {
  await ensure();
  const matches = await syncBracket(input.tournamentId),
    index = matches.findIndex((match) => match.id === input.matchId);
  if (index < 0) throw new Error('Match not found.');
  const selected = matches[index];
  if (![selected.topId, selected.bottomId].includes(input.participantId))
    throw new Error('Choose a player in this match.');
  const winnerId =
    input.result === 'disqualified'
      ? selected.topId === input.participantId
        ? selected.bottomId
        : selected.topId
      : input.participantId;
  if (!winnerId) throw new Error('The opponent is not assigned yet.');
  selected.winnerId = winnerId;
  selected.result = input.result;
  const winnerName =
    selected.topId === winnerId ? selected.topName : selected.bottomName;
  if (selected.round === 'elimination') {
    const eliminationIndex = Number(selected.id.slice(1)) - 1,
      target = matches.find(
        (match) => match.id === `S${Math.floor(eliminationIndex / 2) + 1}`,
      )!;
    if (eliminationIndex % 2 === 0) {
      target.topId = winnerId;
      target.topName = winnerName;
    } else {
      target.bottomId = winnerId;
      target.bottomName = winnerName;
    }
  } else if (selected.round === 'semifinal') {
    const target = matches.find((match) => match.id === 'F1')!;
    if (selected.id === 'S1') {
      target.topId = winnerId;
      target.topName = winnerName;
    } else {
      target.bottomId = winnerId;
      target.bottomName = winnerName;
    }
  }
  await env.DB.prepare(
    'UPDATE tournaments SET bracket_state=?,updated_at=? WHERE id=?',
  )
    .bind(JSON.stringify(matches), new Date().toISOString(), input.tournamentId)
    .run();
  return { matches };
}

export async function updatePublishedTournament(id: string, input: any) {
  await ensure();
  const result = await env.DB.prepare(
    "UPDATE tournaments SET title=?,division=?,description=?,first_prize_centavos=?,second_prize_centavos=?,third_prize_centavos=?,updated_at=? WHERE id=? AND status='published'",
  )
    .bind(
      input.title,
      input.division,
      input.description,
      input.firstPrizeCentavos,
      input.secondPrizeCentavos,
      input.thirdPrizeCentavos,
      new Date().toISOString(),
      id,
    )
    .run();
  if (result.meta.changes !== 1)
    throw new Error('Published tournament not found.');
  return { id, status: 'published' };
}

export async function removeTournament(id: string) {
  await ensure();
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE bookings SET status='cancelled',court_number=NULL,updated_at=? WHERE player_id=? AND status IN ('confirmed','checked_in')",
    ).bind(new Date().toISOString(), `tournament:${id}`),
    env.DB.prepare(
      'DELETE FROM tournament_registrations WHERE tournament_id=?',
    ).bind(id),
    env.DB.prepare('DELETE FROM tournaments WHERE id=?').bind(id),
  ]);
  return { id, removed: true };
}
export async function tournamentFinancials(tournament: any, count: number) {
  const venue = (await getVenueSettings()) as { priceCentavos: number } | null;
  const gross = tournament.registration_centavos * count,
    courtCost = (venue?.priceCentavos ?? 25000) * tournament.duration_hours,
    net = Math.max(0, gross - courtCost);
  return {
    gross,
    courtCost,
    net,
    suggestedFirst: Math.floor(net / 2),
    suggestedSecond: Math.floor(net * 0.3),
    suggestedThird: net - Math.floor(net / 2) - Math.floor(net * 0.3),
  };
}
