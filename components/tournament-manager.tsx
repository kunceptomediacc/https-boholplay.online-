'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
const money = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
});
const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
type Tournament = Record<string, any>;

function MatchCard({
  label,
  topSeed,
  topName,
  bottomSeed,
  bottomName,
  final = false,
}: {
  label: string;
  topSeed?: number;
  topName: string;
  bottomSeed?: number;
  bottomName: string;
  final?: boolean;
}) {
  return (
    <div className={`match-card${final ? ' match-card-final' : ''}`}>
      <small>
        {final ? '🏆 ' : ''}
        {label}
      </small>
      <div className="match-player">
        <b>{topSeed ?? '—'}</b>
        <span>{topName}</span>
      </div>
      <div className="match-player">
        <b>{bottomSeed ?? '—'}</b>
        <span>{bottomName}</span>
      </div>
    </div>
  );
}

function TournamentBracket({ names }: { names: string[] }) {
  const seed = (number: number) =>
    names[number - 1] || `Seed ${number} · To be decided`;
  const eightEntries = names.length > 6;
  return (
    <div className="visual-bracket-wrap">
      <p className="bracket-help">
        {names.length
          ? `${names.length} registered ${names.length === 1 ? 'entry' : 'entries'} · seeded automatically`
          : 'Registrations will fill the seeded matches automatically.'}
      </p>
      <div className={`visual-bracket${eightEntries ? ' bracket-eight' : ''}`}>
        <section className="bracket-stage bracket-opening">
          <h5>{eightEntries ? 'Quarterfinals' : 'Elimination round'}</h5>
          {eightEntries && (
            <MatchCard
              label="Match 1"
              topSeed={1}
              topName={seed(1)}
              bottomSeed={8}
              bottomName={seed(8)}
            />
          )}
          <MatchCard
            label={eightEntries ? 'Match 2' : 'Match 1'}
            topSeed={eightEntries ? 4 : 3}
            topName={seed(eightEntries ? 4 : 3)}
            bottomSeed={eightEntries ? 5 : 6}
            bottomName={seed(eightEntries ? 5 : 6)}
          />
          <MatchCard
            label={eightEntries ? 'Match 3' : 'Match 2'}
            topSeed={eightEntries ? 3 : 4}
            topName={seed(eightEntries ? 3 : 4)}
            bottomSeed={eightEntries ? 6 : 5}
            bottomName={seed(eightEntries ? 6 : 5)}
          />
          {eightEntries && (
            <MatchCard
              label="Match 4"
              topSeed={2}
              topName={seed(2)}
              bottomSeed={7}
              bottomName={seed(7)}
            />
          )}
        </section>
        <section className="bracket-stage bracket-semis">
          <h5>Semifinals</h5>
          <MatchCard
            label="Semifinal 1"
            topSeed={eightEntries ? undefined : 1}
            topName={eightEntries ? 'Winner Match 1' : seed(1)}
            bottomName={eightEntries ? 'Winner Match 2' : 'Winner Match 1'}
          />
          <MatchCard
            label="Semifinal 2"
            topName={eightEntries ? 'Winner Match 3' : 'Winner Match 2'}
            bottomSeed={eightEntries ? undefined : 2}
            bottomName={eightEntries ? 'Winner Match 4' : seed(2)}
          />
        </section>
        <section className="bracket-stage bracket-finals">
          <h5>Finals</h5>
          <MatchCard
            final
            label="Championship"
            topName="Winner Semifinal 1"
            bottomName="Winner Semifinal 2"
          />
          <MatchCard
            label="Third-place match"
            topName="Loser Semifinal 1"
            bottomName="Loser Semifinal 2"
          />
        </section>
      </div>
    </div>
  );
}
export function TournamentManager() {
  const [form, setForm] = useState({
      title: '',
      division: '',
      description: '',
      tournamentType: 'one_day',
      playFormat: 'doubles',
      maxEntries: 8,
      registrationPesos: 500,
      firstPrizePesos: 0,
      secondPrizePesos: 0,
      thirdPrizePesos: 0,
      startDate: today,
      startTime: '08:00',
      durationHours: 8,
      scheduleMode: 'daily',
      customDates: '',
    }),
    [tournaments, setTournaments] = useState<Tournament[]>([]),
    [registrations, setRegistrations] = useState<Tournament[]>([]),
    [price, setPrice] = useState(250),
    [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([
      fetch('/api/owner/tournaments', { cache: 'no-store' }),
      fetch('/api/owner/bookings', { cache: 'no-store' }),
    ]);
    const data = await a.json(),
      venue = await b.json();
    setTournaments(data.tournaments ?? []);
    setRegistrations(data.registrations ?? []);
    setPrice((venue.venue?.priceCentavos ?? 25000) / 100);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const suggested = useMemo(() => {
    const gross = form.maxEntries * form.registrationPesos,
      court = price * form.durationHours,
      net = Math.max(0, gross - court);
    return {
      gross,
      court,
      net,
      first: net * 0.5,
      second: net * 0.3,
      third: net * 0.2,
    };
  }, [form.maxEntries, form.registrationPesos, form.durationHours, price]);
  async function save() {
    setNotice('');
    const response = await fetch('/api/owner/tournaments', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ...form,
        registrationCentavos: form.registrationPesos * 100,
        firstPrizeCentavos: form.firstPrizePesos * 100,
        secondPrizeCentavos: form.secondPrizePesos * 100,
        thirdPrizeCentavos: form.thirdPrizePesos * 100,
      }),
    });
    const data = await response.json();
    setNotice(response.ok ? 'Tournament saved as draft.' : data.error);
    if (response.ok) {
      setForm({ ...form, title: '', description: '' });
      await load();
    }
  }
  async function publish(id: string) {
    const response = await fetch('/api/owner/tournaments', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id, action: 'publish' }),
    });
    const data = await response.json();
    setNotice(
      response.ok ? 'Tournament published to customer accounts.' : data.error,
    );
    await load();
  }
  return (
    <main className="tournament-shell">
      <header>
        <div>
          <a className="wordmark" href="/owner">
            Bohol<span>Play</span>
          </a>
          <p className="eyebrow">Tournament center</p>
          <h1>Create and manage tournaments</h1>
        </div>
        <a href="/owner">Return to dashboard</a>
      </header>
      {notice && <div className="owner-notice">{notice}</div>}
      <section className="tournament-builder">
        <div className="tournament-form">
          <h2>Tournament details</h2>
          <div className="tournament-choice">
            <button
              className={form.tournamentType === 'one_day' ? 'active' : ''}
              onClick={() => setForm({ ...form, tournamentType: 'one_day' })}
            >
              One-day tournament
            </button>
            <button
              className={form.tournamentType === 'scheduled' ? 'active' : ''}
              onClick={() => setForm({ ...form, tournamentType: 'scheduled' })}
            >
              Scheduled tournament
            </button>
          </div>
          <label>
            Title
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Bohol Pickleball Open"
            />
          </label>
          <label>
            Division
            <Input
              value={form.division}
              onChange={(e) => setForm({ ...form, division: e.target.value })}
              placeholder="Mixed Doubles Division"
            />
          </label>
          <label>
            Description
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </label>
          <div className="tournament-choice">
            <button
              className={form.playFormat === 'singles' ? 'active' : ''}
              onClick={() => setForm({ ...form, playFormat: 'singles' })}
            >
              Singles
            </button>
            <button
              className={form.playFormat === 'doubles' ? 'active' : ''}
              onClick={() => setForm({ ...form, playFormat: 'doubles' })}
            >
              Doubles
            </button>
          </div>
          <div className="tournament-fields">
            <label>
              Players / teams
              <Input
                type="number"
                min={2}
                value={form.maxEntries}
                onChange={(e) =>
                  setForm({ ...form, maxEntries: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Registration (₱)
              <Input
                type="number"
                min={0}
                value={form.registrationPesos}
                onChange={(e) =>
                  setForm({
                    ...form,
                    registrationPesos: Number(e.target.value),
                  })
                }
              />
            </label>
            <label>
              Start date
              <Input
                type="date"
                min={today}
                value={form.startDate}
                onChange={(e) =>
                  setForm({ ...form, startDate: e.target.value })
                }
              />
            </label>
            <label>
              Starts at
              <Input
                type="time"
                value={form.startTime}
                onChange={(e) =>
                  setForm({ ...form, startTime: e.target.value })
                }
              />
            </label>
            <label>
              Duration hours
              <Input
                type="number"
                min={1}
                value={form.durationHours}
                onChange={(e) =>
                  setForm({ ...form, durationHours: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Schedule
              <select
                value={form.scheduleMode}
                onChange={(e) =>
                  setForm({ ...form, scheduleMode: e.target.value })
                }
              >
                <option value="daily">Daily</option>
                <option value="custom">Custom dates</option>
              </select>
            </label>
          </div>
          {form.scheduleMode === 'custom' && (
            <label>
              Custom dates
              <textarea
                rows={2}
                placeholder="2026-09-10, 2026-09-12"
                value={form.customDates}
                onChange={(e) =>
                  setForm({ ...form, customDates: e.target.value })
                }
              />
            </label>
          )}
          <h3>Prize amounts</h3>
          <div className="tournament-fields">
            <label>
              First place
              <Input
                type="number"
                value={form.firstPrizePesos}
                onChange={(e) =>
                  setForm({ ...form, firstPrizePesos: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Second place
              <Input
                type="number"
                value={form.secondPrizePesos}
                onChange={(e) =>
                  setForm({ ...form, secondPrizePesos: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Third place
              <Input
                type="number"
                value={form.thirdPrizePesos}
                onChange={(e) =>
                  setForm({ ...form, thirdPrizePesos: Number(e.target.value) })
                }
              />
            </label>
          </div>
          <Button onClick={save}>Save tournament draft</Button>
        </div>
        <aside className="pot-card">
          <p className="eyebrow">Suggested pot money</p>
          <strong>{money.format(suggested.net)}</strong>
          <span>Registration: {money.format(suggested.gross)}</span>
          <span>Less court charge: {money.format(suggested.court)}</span>
          <hr />
          <b>1st · {money.format(suggested.first)}</b>
          <b>2nd · {money.format(suggested.second)}</b>
          <b>3rd · {money.format(suggested.third)}</b>
        </aside>
      </section>
      <section className="tournament-list" id="brackets">
        <h2>Saved tournaments</h2>
        {tournaments.length === 0 ? (
          <div className="owner-empty">No tournaments yet.</div>
        ) : (
          tournaments.map((t) => {
            const players = registrations.filter(
                (r) => r.tournament_id === t.id,
              ),
              names = players.map((r) => r.team_name || r.player_name);
            return (
              <article key={t.id}>
                <div className="tournament-title">
                  <div>
                    <span className={`status-pill status-${t.status}`}>
                      {t.status}
                    </span>
                    <h3>{t.title}</h3>
                    <p>
                      {t.division} · {t.play_format} ·{' '}
                      {t.tournament_type.replace('_', ' ')}
                    </p>
                  </div>
                  {t.status === 'draft' && (
                    <Button onClick={() => publish(t.id)}>
                      Save & Publish
                    </Button>
                  )}
                </div>
                <div className="tournament-metrics">
                  <span>
                    {players.length}/{t.max_entries} registered
                  </span>
                  <span>
                    {t.start_date} · {t.start_time}
                  </span>
                  <span>{t.duration_hours} hours</span>
                </div>
                <div className="bracket">
                  <h4>Match bracket</h4>
                  <TournamentBracket names={names} />
                </div>
              </article>
            );
          })
        )}
      </section>
    </main>
  );
}
