import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, messageOf } from '../api';
import { useAuth } from '../auth';
import { Poster } from '../components/Poster';
import { TicketModal } from '../components/TicketModal';
import { boughtLabel, dayLabel, fmtDay, fmtTime, isPast, money, paid, plural, purchases } from '../format';
import type { BookingDetail } from '../types';

export function Tickets() {
  const { user, ready, openAuth } = useAuth();
  const [bookings, setBookings] = useState<BookingDetail[] | null>(null);
  const [error, setError] = useState('');
  const [openKey, setOpenKey] = useState<string | null>(null);

  useEffect(() => {
    if (!user) { setBookings(null); return; }
    api.bookings().then(setBookings).catch((e) => setError(messageOf(e)));
  }, [user]);

  // One stub per showing; each booking row is one ticket.
  const stubs = useMemo(() => {
    const groups = new Map<string, BookingDetail[]>();
    for (const b of bookings ?? []) {
      const key = `${b.showing_id}:${b.status}`;
      groups.set(key, [...(groups.get(key) ?? []), b]);
    }
    return [...groups.values()];
  }, [bookings]);

  // Looked up by key, so signing out (which empties the list) also closes the modal.
  const opened = stubs.find((g) => stubKey(g) === openKey);
  const close = useCallback(() => setOpenKey(null), []);

  if (!ready) return <section className="band"><div className="wrap"><p className="empty">Loading…</p></div></section>;

  if (!user) {
    return (
      <section className="band">
        <div className="wrap narrow">
          <h1 className="h1s">My tickets</h1>
          <p>Sign in to see the tickets you've booked.</p>
          <div className="row">
            <button className="btn gold" type="button" onClick={() => openAuth('login')}>Sign in</button>
            <button className="btn" type="button" onClick={() => openAuth('signup')}>Create account</button>
          </div>
        </div>
      </section>
    );
  }

  // Stubs arrive soonest first. Upcoming ones are grouped by show date; past ones read newest first.
  const past = stubs.filter((g) => isPast(g[0].showing.time)).reverse();
  const active = stubs.filter((g) => !isPast(g[0].showing.time));
  const days = [...new Set(active.map((g) => g[0].showing.time.slice(0, 10)))];
  const count = (groups: BookingDetail[][]) => plural(groups.reduce((n, g) => n + g.length, 0), 'ticket');

  const dayHeading = (date: string) => {
    const label = dayLabel(date);
    const full = fmtDay(`${date}T00:00`);
    return label === 'Today' || label === 'Tomorrow' ? `${label} · ${full}` : full;
  };

  return (
    <section className="band">
      <div className="wrap">
        <div className="bar">
          <h1 className="h1s">My tickets</h1>
          <Link className="btn" to="/">Book more</Link>
        </div>
        {error && <p className="err">{error}</p>}
        {bookings && (stubs.length ? (
          <>
            <section className="tix">
              <h2>Active tickets <span>{count(active)}</span></h2>
              {days.length === 0 && <p className="empty">No active tickets.</p>}
              {days.map((d) => (
                <div key={d}>
                  <h3 className="day">{dayHeading(d)}</h3>
                  <div className="stubs">
                    {active.filter((g) => g[0].showing.time.startsWith(d)).map((g) => <Stub key={stubKey(g)} group={g} onOpen={() => setOpenKey(stubKey(g))} />)}
                  </div>
                </div>
              ))}
            </section>
            <section className="tix">
              <h2>Past tickets <span>{count(past)}</span></h2>
              {past.length ? (
                <div className="stubs">{past.map((g) => <Stub key={stubKey(g)} group={g} onOpen={() => setOpenKey(stubKey(g))} />)}</div>
              ) : <p className="empty">No past tickets.</p>}
            </section>
          </>
        ) : <p className="empty">No tickets yet. Pick a movie to book your first.</p>)}
      </div>
      {opened && <TicketModal group={opened} onClose={close} />}
    </section>
  );
}

const stubKey = (group: BookingDetail[]) => `${group[0].showing_id}:${group[0].status}`;

function Stub({ group, onOpen }: { group: BookingDetail[]; onOpen: () => void }) {
  const b = group[0];
  const past = isPast(b.showing.time);
  const n = group.length;
  return (
    <article className="stub" role="button" tabIndex={0} aria-haspopup="dialog" onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault(); // Space would scroll the page
        onOpen();
      }}>
      <Poster movie={b.movie} label={false} />
      <div>
        <h3>{b.movie.name}</h3>
        <p className="when">{fmtDay(b.showing.time)} · {fmtTime(b.showing.time)}</p>
        <p>{b.theater.name} · {b.theater.location}</p>
      </div>
      <div className="side">
        <b>{n}</b>
        <span>{n === 1 ? 'ticket' : 'tickets'}</span>
        <span className={past ? 'status past' : 'status'}>{past ? 'Past' : b.status}</span>
        <span>{money(paid(group))}</span>
      </div>
      <ul className="buys">
        {purchases(group).map(({ at, items }) => (
          <li key={at}>
            <span>{boughtLabel(at)}</span>
            <span>{plural(items.length, 'ticket')} · {money(paid(items))}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}
