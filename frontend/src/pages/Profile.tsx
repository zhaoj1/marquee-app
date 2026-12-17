import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, messageOf } from '../api';
import { useAuth } from '../auth';
import { Poster } from '../components/Poster';
import { TicketModal } from '../components/TicketModal';
import { TicketStub } from '../components/TicketStub';
import { fmtDate, groupByShowing, groupKey, isPast, plural, runtime } from '../format';
import type { BookingDetail, MovieBase } from '../types';

export function Profile() {
  const { user, ready, openAuth } = useAuth();
  const [bookings, setBookings] = useState<BookingDetail[] | null>(null);
  const [error, setError] = useState('');
  const [openKey, setOpenKey] = useState<string | null>(null);

  useEffect(() => {
    if (!user) { setBookings(null); return; }
    api.bookings().then(setBookings).catch((e) => setError(messageOf(e)));
  }, [user]);

  // Cancelled tickets count as neither active nor watched.
  const stubs = useMemo(() => groupByShowing((bookings ?? []).filter((b) => b.status === 'confirmed')), [bookings]);
  const active = useMemo(() => stubs.filter((g) => !isPast(g[0].showing.time)), [stubs]);

  // One entry per movie: when it was last watched and at how many showings.
  const history = useMemo(() => {
    const byMovie = new Map<number, { movie: MovieBase; last: string; times: number }>();
    for (const g of stubs) {
      if (!isPast(g[0].showing.time)) continue;
      const { movie, showing } = g[0];
      const seen = byMovie.get(movie.id);
      byMovie.set(movie.id, { movie, last: seen && seen.last > showing.time ? seen.last : showing.time, times: (seen?.times ?? 0) + 1 });
    }
    return [...byMovie.values()].sort((a, b) => b.last.localeCompare(a.last));
  }, [stubs]);

  const opened = stubs.find((g) => groupKey(g) === openKey);
  const close = useCallback(() => setOpenKey(null), []);

  if (!ready) return <section className="band"><div className="wrap"><p className="empty">Loading…</p></div></section>;

  if (!user) {
    return (
      <section className="band">
        <div className="wrap narrow">
          <h1 className="h1s">Profile</h1>
          <p>Sign in to see your account, tickets and watch history.</p>
          <div className="row">
            <button className="btn gold" type="button" onClick={() => openAuth('login')}>Sign in</button>
            <button className="btn" type="button" onClick={() => openAuth('signup')}>Create account</button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="band">
      <div className="wrap">
        <h1 className="h1s">Profile</h1>

        <section className="tix">
          <h2>Account</h2>
          <dl className="acct">
            <dt>Name</dt><dd>{user.name}</dd>
            <dt>Username</dt><dd>{user.email}</dd>
            <dt>Email</dt><dd>{user.email}</dd>
          </dl>
        </section>

        {error && <p className="err">{error}</p>}

        <section className="tix">
          <div className="bar">
            <h2>Active tickets <span>{bookings ? plural(active.reduce((n, g) => n + g.length, 0), 'ticket') : ''}</span></h2>
            <Link className="btn" to="/tickets">View all tickets</Link>
          </div>
          {bookings && (active.length ? (
            <div className="stubs">
              {active.map((g) => <TicketStub key={groupKey(g)} group={g} onOpen={() => setOpenKey(groupKey(g))} />)}
            </div>
          ) : <p className="empty">No active tickets. <Link className="back" to="/">Browse movies</Link></p>)}
        </section>

        <section className="tix">
          <h2>Watch history <span>{bookings ? plural(history.length, 'movie') : ''}</span></h2>
          {bookings && (history.length ? (
            <div className="hist">
              {history.map(({ movie, last, times }) => (
                <Link className="hcard" to={`/movies/${movie.id}`} key={movie.id}>
                  <Poster movie={movie} label={false} />
                  <div>
                    <h3>{movie.name}</h3>
                    <p>{movie.genre} · {runtime(movie.runtime_min)} · {movie.rating}</p>
                    <p className="when">Last watched {fmtDate(last.slice(0, 10))}</p>
                    <p>{times === 1 ? 'Watched once' : `Watched ${times} times`}</p>
                  </div>
                </Link>
              ))}
            </div>
          ) : <p className="empty">Nothing yet. Movies you've seen show up here once their showtime has passed.</p>)}
        </section>
      </div>
      {opened && <TicketModal group={opened} onClose={close} />}
    </section>
  );
}
