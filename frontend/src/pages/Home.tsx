import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, messageOf } from '../api';
import { Poster } from '../components/Poster';
import { runtime } from '../format';
import type { Movie } from '../types';
import { useDebounced } from '../useDebounced';

export function Home() {
  const [popular, setPopular] = useState<Movie[] | null>(null); // unfiltered, for the hero
  const [results, setResults] = useState<Movie[] | null>(null);
  const [query, setQuery] = useState('');
  const q = useDebounced(query.trim());
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    api.movies(q || undefined)
      .then((list) => {
        if (!live) return;
        setResults(list);
        if (!q) setPopular(list);
        setError('');
      })
      .catch((e) => live && setError(messageOf(e)));
    return () => { live = false; };
  }, [q]);

  const top = popular?.[0];

  return (
    <>
      <section className="hero band">
        {top ? (
          <div className="hero-in">
            <Link to={`/movies/${top.id}`}><Poster movie={top} big /></Link>
            <div>
              <p className="kicker">Most booked right now</p>
              <h1>{top.name}</h1>
              <p className="meta">{top.genre} · {runtime(top.runtime_min)} · {top.rating}</p>
              <p className="tag">{top.tagline}</p>
              <div className="row">
                <Link className="btn gold" to={`/movies/${top.id}`}>Get showtimes</Link>
                <Link className="btn ghost" to="/theaters">Find a theater</Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="wrap"><p className="empty">{error || 'Loading movies…'}</p></div>
        )}
      </section>

      <section className="band">
        <div className="wrap">
          <div className="bar">
            <h2>Popular movies</h2>
            <label className="search">
              <span className="sr">Search movies by name</span>
              <input type="search" placeholder="Search movies by name" autoComplete="off"
                value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>
          {error && popular && <p className="err">{error}</p>}
          {results && (results.length ? (
            <div className="grid">
              {results.map((m) => (
                <Link className="card" to={`/movies/${m.id}`} key={m.id}>
                  <Poster movie={m} />
                  <h3>{m.name}</h3>
                  <p>{m.genre} · {runtime(m.runtime_min)} · {m.rating}</p>
                  <p className="booked">{m.booked} tickets booked</p>
                </Link>
              ))}
            </div>
          ) : <p className="empty">No movies match that name.</p>)}
        </div>
      </section>
    </>
  );
}
