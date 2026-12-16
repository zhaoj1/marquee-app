import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { boughtLabel, fmtDay, fmtTime, isPast, money, numbers, paid, plural, purchases, runtime, ticketPrices } from '../format';
import type { BookingDetail } from '../types';
import { Poster } from './Poster';

// Purchase details for one stub: every ticket the user holds for that showing.
export function TicketModal({ group, onClose }: { group: BookingDetail[]; onClose: () => void }) {
  const { movie, theater, showing, status } = group[0];
  const n = group.length;
  const past = isPast(showing.time);
  const close = useRef<HTMLButtonElement>(null);

  // Focus moves into the modal, and back to the ticket when it closes.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    return () => opener?.focus();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div id="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal details" role="dialog" aria-modal="true" aria-labelledby="ticket-title">
        <button ref={close} className="x" type="button" aria-label="Close" onClick={onClose}>×</button>
        <h2 id="ticket-title">{movie.name}</h2>
        <div className="order-body">
          <Poster movie={movie} label={false} />
          <div>
            <p className="meta">{movie.genre} · {runtime(movie.runtime_min)} · {movie.rating}</p>
            <span className={past ? 'status past' : 'status'}>{past ? 'Past' : status}</span>
          </div>
        </div>
        <dl>
          <dt>Theater</dt><dd>{theater.name}<br />{theater.location}</dd>
          <dt>Showtime</dt><dd>{fmtDay(showing.time)} · {fmtTime(showing.time)}</dd>
          <dt>Tickets</dt><dd>{n}</dd>
        </dl>
        <h3>Purchases</h3>
        <ul className="buys">
          {purchases(group).map(({ at, items }) => (
            <li key={at}>
              <span>{boughtLabel(at)}</span>
              <span>{plural(items.length, 'ticket')} × {ticketPrices(items)} · {money(paid(items))}</span>
              <small>Confirmation {items.length === 1 ? 'number' : 'numbers'}: {numbers(items.map((b) => b.id))}</small>
            </li>
          ))}
        </ul>
        <div className="total"><span>Total paid</span><b>{money(paid(group))}</b></div>
        <Link className="btn gold" to={`/movies/${movie.id}`}>View movie</Link>
      </div>
    </div>
  );
}
