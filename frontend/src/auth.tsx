import {
  createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode,
} from 'react';
import { api, ApiError, hasToken, messageOf, setToken } from './api';
import { useToast } from './toast';
import type { SignupInput, User } from './types';

type Mode = 'login' | 'signup';

interface AuthContextValue {
  user: User | null;
  ready: boolean; // false until a saved session has been checked
  openAuth: (mode: Mode, after?: () => void) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!hasToken());
  const [mode, setMode] = useState<Mode | null>(null);
  const after = useRef<(() => void) | null>(null);
  const toast = useToast();

  // Restore a saved session.
  useEffect(() => {
    if (!hasToken()) return;
    api.me()
      .then(setUser)
      .catch((e) => { if (e instanceof ApiError && e.status === 401) setToken(null); })
      .finally(() => setReady(true));
  }, []);

  const openAuth = useCallback((m: Mode, then?: () => void) => {
    after.current = then ?? null;
    setMode(m);
  }, []);

  const close = () => { setMode(null); after.current = null; };

  const done = (u: User, token: string) => {
    setToken(token);
    setUser(u);
    toast(`Welcome, ${u.name.split(' ')[0]}`);
    const then = after.current;
    close();
    then?.();
  };

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* the session is dropped locally either way */ }
    setToken(null);
    setUser(null);
    toast('Signed out');
  }, [toast]);

  return (
    <AuthContext.Provider value={{ user, ready, openAuth, logout }}>
      {children}
      {mode && <AuthModal mode={mode} setMode={setMode} onClose={close} onDone={done} />}
    </AuthContext.Provider>
  );
}

interface ModalProps {
  mode: Mode;
  setMode: (m: Mode) => void;
  onClose: () => void;
  onDone: (u: User, token: string) => void;
}

function AuthModal({ mode, setMode, onClose, onDone }: ModalProps) {
  const signup = mode === 'signup';
  const [form, setForm] = useState<SignupInput>({ name: '', email: '', address: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => { first.current?.focus(); setError(''); }, [mode]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (k: keyof SignupInput) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = signup ? await api.signup(form) : await api.login(form.email, form.password);
      onDone(res.user, res.token);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div id="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="x" type="button" aria-label="Close" onClick={onClose}>×</button>
        <h2 id="auth-title">{signup ? 'Create account' : 'Sign in'}</h2>
        <div className="tabs" role="tablist">
          <button type="button" role="tab" className="tab" aria-selected={!signup} onClick={() => setMode('login')}>Sign in</button>
          <button type="button" role="tab" className="tab" aria-selected={signup} onClick={() => setMode('signup')}>Create account</button>
        </div>
        <form onSubmit={submit} noValidate>
          {signup && (<>
            <label htmlFor="a-name">Name</label>
            <input id="a-name" ref={first} autoComplete="name" value={form.name} onChange={set('name')} />
          </>)}
          <label htmlFor="a-email">Email</label>
          <input id="a-email" ref={signup ? undefined : first} type="email" autoComplete="email" value={form.email} onChange={set('email')} />
          {signup && (<>
            <label htmlFor="a-addr">Address</label>
            <input id="a-addr" autoComplete="street-address" value={form.address} onChange={set('address')} />
          </>)}
          <label htmlFor="a-pass">Password</label>
          <input id="a-pass" type="password" autoComplete={signup ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} />
          <p className="err" role="alert">{error}</p>
          <button className="btn gold" type="submit" disabled={busy}>{busy ? 'One moment…' : signup ? 'Create account' : 'Sign in'}</button>
        </form>
        {!signup && <p className="hint">Demo account: demo@marquee.test, password popcorn</p>}
      </div>
    </div>
  );
}
