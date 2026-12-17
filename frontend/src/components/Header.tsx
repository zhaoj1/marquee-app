import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';

const NAV = [
  { to: '/', label: 'Movies', match: (p: string) => p === '/' || p.startsWith('/movies') },
  { to: '/theaters', label: 'Theaters', match: (p: string) => p.startsWith('/theaters') },
  { to: '/tickets', label: 'My tickets', match: (p: string) => p.startsWith('/tickets') },
];

export function Header() {
  const { pathname } = useLocation();
  const { user, openAuth, logout } = useAuth();

  return (
    <header>
      <div className="hd">
        <Link className="logo" to="/">
          <svg viewBox="0 0 30 30" aria-hidden="true">
            <rect x="2" y="7" width="26" height="17" rx="3" fill="#ffd447" />
            <g fill="#b3132b">
              {[7, 12, 17, 22].map((x) => <circle key={`t${x}`} cx={x} cy={11} r={1.6} />)}
              {[7, 12, 17, 22].map((x) => <circle key={`b${x}`} cx={x} cy={20} r={1.6} />)}
            </g>
          </svg>
          Marquee
        </Link>
        <nav>
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} aria-current={n.match(pathname) ? 'page' : undefined}>{n.label}</Link>
          ))}
        </nav>
        <div id="who">
          {user ? (
            <>
              <Link className="hi" to="/profile" aria-current={pathname.startsWith('/profile') ? 'page' : undefined}>Hi, {user.name.split(' ')[0]}</Link>
              <button className="btn" type="button" onClick={() => void logout()}>Sign out</button>
            </>
          ) : (
            <>
              <button className="btn" type="button" onClick={() => openAuth('login')}>Sign in</button>
              <button className="btn gold" type="button" onClick={() => openAuth('signup')}>Create account</button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
