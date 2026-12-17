import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, messageOf } from '../api';
import { MovieCarousel } from '../components/MovieCarousel';
import { Poster } from '../components/Poster';
import type { Movie, TheaterSummary } from '../types';
import { useDebounced } from '../useDebounced';

export function Theaters() {
  const [theaters, setTheaters] = useState<TheaterSummary[] | null>(null);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [query, setQuery] = useState('');
  const q = useDebounced(query.trim());
  const [error, setError] = useState('');

  useEffect(() => { api.movies().then(setMovies).catch((e) => setError(messageOf(e))); }, []);

  useEffect(() => {
    let live = true;
    api.theaters(q || undefined)
      .then((t) => { if (live) { setTheaters(t); setError(''); } })
      .catch((e) => live && setError(messageOf(e)));
    return () => { live = false; };
  }, [q]);

  const movieById = useMemo(() => new Map(movies.map((m) => [m.id, m])), [movies]);

  return (
    <section className="band">
      <div className="wrap">
        <div className="bar">
          <h1 className="h1s">Theaters</h1>
          <label className="search">
            <span className="sr">Search theaters by location or name</span>
            <input type="search" placeholder="Search by location or name, e.g. Brooklyn" autoComplete="off"
              value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        </div>
        {error && <p className="err">{error}</p>}
        {theaters && (theaters.length ? (
          <div className="tl">
            {theaters.map((t) => (
              <article className="thc" key={t.id}>
                <div>
                  <h3>{t.name}</h3>
                  <p>{t.location} · {t.screens} screens</p>
                </div>
                <MovieCarousel label={`Now playing at ${t.name}`}>
                  {t.now_playing.map((id) => {
                    const m = movieById.get(id);
                    return m ? (
                      <Link to={`/movies/${id}`} key={id}>
                        <Poster movie={m} label={false} />
                        <span>{m.name}</span>
                      </Link>
                    ) : null;
                  })}
                </MovieCarousel>
              </article>
            ))}
          </div>
        ) : <p className="empty">No theaters match that search.</p>)}
      </div>
    </section>
  );
}
