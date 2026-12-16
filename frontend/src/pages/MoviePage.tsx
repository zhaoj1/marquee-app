import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError, messageOf } from '../api';
import { useAuth } from '../auth';
import { Poster } from '../components/Poster';
import { QuantityPicker } from '../components/QuantityPicker';
import { dayLabel, fmtDay, fmtTime, isPast, money, runtime } from '../format';
import type { Movie, Showing, Theater } from '../types';

export function MoviePage() {
  const movieId = Number(useParams().id);
  const navigate = useNavigate();
  const { user, ready, openAuth } = useAuth();

  const [movie, setMovie] = useState<Movie | null | undefined>(undefined); // null = not found
  const [shows, setShows] = useState<Showing[]>([]);
  const [day, setDay] = useState<string | null>(null);
  const [pickId, setPickId] = useState<number | null>(null);
  const [qty, setQty] = useState(2);
  const [error, setError] = useState('');

  const loadShows = () => api.showings(movieId).then((s) => { setShows(s); return s; });

  useEffect(() => {
    let live = true;
    setMovie(undefined); setPickId(null); setError('');
    Promise.all([api.movies(), loadShows()])
      .then(([movies, s]) => {
        if (!live) return;
        setMovie(movies.find((m) => m.id === movieId) ?? null);
        setDay(s[0]?.time.slice(0, 10) ?? null);
      })
      .catch((e) => {
        if (!live) return;
        if (e instanceof ApiError && e.status === 404) setMovie(null);
        else setError(messageOf(e));
      });
    return () => { live = false; };
  }, [movieId]); // loadShows only depends on movieId

  const days = useMemo(() => [...new Set(shows.map((s) => s.time.slice(0, 10)))], [shows]);
  const byTheater = useMemo(() => {
    const groups = new Map<number, { theater: Theater; shows: Showing[] }>();
    for (const s of shows) {
      if (s.time.slice(0, 10) !== day) continue;
      const g = groups.get(s.theater_id) ?? { theater: s.theater, shows: [] };
      g.shows.push(s);
      groups.set(s.theater_id, g);
    }
    return [...groups.values()];
  }, [shows, day]);

  const pick = shows.find((s) => s.id === pickId) ?? null;
  const maxQty = pick ? Math.max(1, pick.seats_left) : Infinity;
  useEffect(() => { setQty((q) => Math.min(Math.max(q, 1), maxQty)); }, [maxQty]);

  // Signed-out visitors sign in (or create an account) first, then carry on to the review page.
  function review() {
    if (!pick) return;
    const goToReview = () => navigate(`/checkout/${movieId}/${pick.id}?qty=${qty}`);
    if (user) goToReview();
    else openAuth('login', goToReview);
  }

  if (movie === null) {
    return <section className="band"><div className="wrap"><h1 className="h1s">Movie not found</h1><Link className="back" to="/">Back to movies</Link></div></section>;
  }
  if (movie === undefined) {
    return <section className="band"><div className="wrap"><p className="empty">{error || 'Loading…'}</p></div></section>;
  }

  return (
    <>
      <section className="band mv">
        <div className="mv-in">
          <Poster movie={movie} big />
          <div>
            <Link className="back" to="/">All movies</Link>
            <h1>{movie.name}</h1>
            <p className="meta">{movie.genre} · {runtime(movie.runtime_min)} · {movie.rating}</p>
            <p className="tag">{movie.tagline}</p>
            <code>{movie.image_bucket}</code>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap two">
          <div>
            <div className="bar">
              <h2>Showtimes</h2>
              <div className="tabs" role="tablist">
                {days.map((d) => (
                  <button key={d} type="button" role="tab" className="tab" aria-selected={d === day}
                    onClick={() => { setDay(d); setPickId(null); }}>
                    {dayLabel(d)} · {fmtDay(`${d}T00:00`)}
                  </button>
                ))}
              </div>
            </div>
            {byTheater.length === 0 && <p className="empty">No showings this day.</p>}
            {byTheater.map(({ theater, shows: ts }) => (
              <div className="th" key={theater.id}>
                <h3>{theater.name}</h3>
                <p>{theater.location}</p>
                <div className="chips">
                  {ts.map((s) => {
                    const past = isPast(s.time);
                    const sold = s.seats_left <= 0;
                    return (
                      <button key={s.id} type="button" className="chip" aria-pressed={s.id === pickId}
                        disabled={past || sold} onClick={() => { setPickId(s.id); setError(''); }}>
                        <b>{fmtTime(s.time)}</b>
                        <span>{money(s.price)} · {past ? 'Started' : sold ? 'Sold out' : `${s.seats_left} seats left`}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <aside className="checkout" aria-live="polite">
            {!pick ? (
              <>
                <h3>Book tickets</h3>
                <p>Pick a showtime to see seats and the total.</p>
                {error && <p className="err">{error}</p>}
              </>
            ) : (
              <>
                <div className="ticket-top">
                  <h3>{movie.name}</h3>
                  <p>{pick.theater.name}</p>
                  <p>{fmtDay(pick.time)} · {fmtTime(pick.time)}</p>
                </div>
                <p>{money(pick.price)} per ticket · {pick.seats_left} seats left</p>
                <QuantityPicker value={qty} max={maxQty} onChange={setQty} />
                <div className="total"><span>Total</span><b>{money(pick.price * qty)}</b></div>
                <button className="btn gold" type="button" disabled={!ready || pick.seats_left <= 0} onClick={review}>
                  {user || !ready ? 'Review order' : 'Sign in to book'}
                </button>
              </>
            )}
          </aside>
        </div>
      </section>
    </>
  );
}
