import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import { fmtDay, fmtTime, money, plural } from '../format';
import type { MovieBase, Theater } from '../types';

// What the review page hands over once a purchase goes through.
export interface Order {
  userId: number;
  bookingIds: number[];
  movie: MovieBase;
  theater: Theater;
  time: string;
  price: number;
}

// "#41–#52" for a consecutive run, otherwise every number.
function numbers(ids: number[]) {
  const [first, last] = [ids[0], ids[ids.length - 1]];
  if (ids.length > 2 && last - first === ids.length - 1) return `#${first}–#${last}`;
  return ids.map((id) => `#${id}`).join(', ');
}

export function Booked() {
  const order = useLocation().state as Order | null;
  const { user, ready } = useAuth();

  if (!ready) return <section className="band"><div className="wrap"><p className="empty">Loading…</p></div></section>;
  if (!order || user?.id !== order.userId) return <Navigate to="/tickets" replace />;

  const n = order.bookingIds.length;
  return (
    <section className="band">
      <div className="wrap narrow">
        <h1 className="h1s">You're booked</h1>
        <p>Enjoy the show, {user.name.split(' ')[0]}.</p>
        <div className="checkout order">
          <div className="ticket-top">
            <h3>{order.movie.name}</h3>
            <p>{order.theater.name} · {order.theater.location}</p>
            <p>{fmtDay(order.time)} · {fmtTime(order.time)}</p>
          </div>
          <p>{plural(n, 'ticket')} · {money(order.price)} each</p>
          <p>Confirmation {n === 1 ? 'number' : 'numbers'}: {numbers(order.bookingIds)}</p>
          <div className="total"><span>Total paid</span><b>{money(order.price * n)}</b></div>
          <Link className="btn gold" to="/tickets">My tickets</Link>
        </div>
      </div>
    </section>
  );
}
