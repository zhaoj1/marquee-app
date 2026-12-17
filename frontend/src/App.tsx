import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './auth';
import { ApiLog } from './components/ApiLog';
import { Header } from './components/Header';
import { Booked } from './pages/Booked';
import { Checkout } from './pages/Checkout';
import { Home } from './pages/Home';
import { MoviePage } from './pages/MoviePage';
import { Profile } from './pages/Profile';
import { Theaters } from './pages/Theaters';
import { Tickets } from './pages/Tickets';
import { ToastProvider } from './toast';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <ScrollToTop />
        <Header />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/movies/:id" element={<MoviePage />} />
            <Route path="/checkout/:movieId/:showingId" element={<Checkout />} />
            <Route path="/booked" element={<Booked />} />
            <Route path="/theaters" element={<Theaters />} />
            <Route path="/tickets" element={<Tickets />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="*" element={
              <section className="band"><div className="wrap"><h1 className="h1s">Page not found</h1><Link className="back" to="/">Back to movies</Link></div></section>
            } />
          </Routes>
        </main>
        <footer className="band">
          <div className="wrap">
            <span>Marquee Cinemas</span>
            <span>Movies, theaters and showtimes are sample data.</span>
          </div>
        </footer>
        <ApiLog />
      </AuthProvider>
    </ToastProvider>
  );
}
