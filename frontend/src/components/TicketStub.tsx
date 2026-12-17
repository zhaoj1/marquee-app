import { boughtLabel, fmtDay, fmtTime, isPast, money, paid, plural, purchases } from '../format';
import type { BookingDetail } from '../types';
import { Poster } from './Poster';

// One ticket card: every ticket held for a showing. Opens its details when clicked.
export function TicketStub({ group, onOpen }: { group: BookingDetail[]; onOpen: () => void }) {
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
