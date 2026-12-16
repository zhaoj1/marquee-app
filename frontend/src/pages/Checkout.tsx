import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, ApiError, messageOf } from '../api';
import { useAuth } from '../auth';
import { Poster } from '../components/Poster';
import { QuantityPicker } from '../components/QuantityPicker';
import { fmtDay, fmtTime, isPast, money, plural } from '../format';
import type { Movie, Showing } from '../types';
import type { Order } from './Booked';

export function Checkout() {
  const params = useParams();
  const movieId = Number(params.movieId);
  const showingId = Number(params.showingId);
  const navigate = useNavigate();
  const { user, ready } = useAuth();
  const [search, setSearch] = useSearchParams();

  // null = no such movie or showing
  const [data, setData] = useState<{ movie: Movie; show: Showing } | null | undefined>(undefined);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const [movies, shows] = await Promise.all([api.movies(), api.showings(movieId)]);
    const movie = movies.find((m) => m.id === movieId);
    const show = shows.find((s) => s.id === showingId);
    setData(movie && show ? { movie, show } : null);
  }

  useEffect(() => {
    setData(undefined); setError('');
    load().catch((e) => {
      if (e instanceof ApiError && e.status === 404) setData(null);
      else setError(messageOf(e));
    });
  }, [movieId, showingId]); // load only depends on these

  const back = (title: string, text: string) => (
    <section className="band">
      <div className="wrap narrow">
        <h1 className="h1s">{title}</h1>
        <p>{text}</p>
        <Link className="back" to={data ? `/movies/${movieId}` : '/'}>{data ? 'Back to showtimes' : 'Back to movies'}</Link>
      </div>
    </section>
  );

  // Only signed-in users review an order; the movie page asks them to sign in.
  if (ready && !user) return <Navigate to={`/movies/${movieId}`} replace />;
  if (data === null) return back('Showing not found', 'That showtime is no longer listed.');
  if (data === undefined || !ready) {
    return <section className="band"><div className="wrap"><p className="empty">{error || 'Loading…'}</p></div></section>;
  }

  const { movie, show } = data;
  if (isPast(show.time)) return back('Showing already started', 'Pick a later showtime.');
  if (show.seats_left <= 0) return back('Sold out', 'There are no seats left for this showing.');

  // The count lives in the URL, so a refresh keeps it.
  const wanted = Math.max(1, Math.floor(Number(search.get('qty'))) || 1);
  const qty = Math.min(wanted, show.seats_left);

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      const bookings = await api.book(show.id, qty);
      const order: Order = {
        userId: bookings[0].user_id,
        bookingIds: bookings.map((b) => b.id),
        movie, theater: show.theater, time: show.time, price: bookings[0].price_paid,
      };
      // replace: Back from the success page must not land on a page that can buy again.
      navigate('/booked', { replace: true, state: order });
    } catch (e) {
      setError(messageOf(e));
      if (e instanceof ApiError && e.status === 409) await load().catch(() => {}); // seats changed under us
      setBusy(false);
    }
  }

  return (
    <section className="band">
      <div className="wrap narrow">
        <h1 className="h1s">Review your order</h1>
        <p>Nothing is booked until you confirm.</p>
        <div className="checkout order">
          <div className="ticket-top">
            <h3>{movie.name}</h3>
            <p>{show.theater.name} · {show.theater.location}</p>
            <p>{fmtDay(show.time)} · {fmtTime(show.time)}</p>
          </div>
          <div className="order-body">
            <Poster movie={movie} label={false} />
            <div>
              <p>{money(show.price)} per ticket · {show.seats_left} seats left</p>
              <QuantityPicker value={qty} max={show.seats_left} disabled={busy}
                onChange={(n) => setSearch({ qty: String(n) }, { replace: true })} />
              {wanted > show.seats_left && (
                <p className="err">Only {plural(show.seats_left, 'seat')} left, so your order was lowered from {wanted}.</p>
              )}
            </div>
          </div>
          <div className="total"><span>Total</span><b>{money(show.price * qty)}</b></div>
          <button className="btn gold" type="button" disabled={busy} onClick={() => void confirm()}>
            {busy ? 'Booking…' : 'Confirm purchase'}
          </button>
          <p className="err" role="alert">{error}</p>
        </div>
      </div>
    </section>
  );
}
