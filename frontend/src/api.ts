import type {
  AuthResponse, Booking, BookingDetail, Movie, MovieDetail, Showing, SignupInput, TheaterSummary, User,
} from './types';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// ---------- request log (shown in the "API calls" panel) ----------
export interface LogEntry {
  id: number;
  method: string;
  path: string;
  body?: unknown;
  status: number;
  ms: number;
  response: unknown;
}

const MAX_LOG = 50;
let entries: LogEntry[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

export const apiLog = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  },
  get: () => entries,
};

function record(e: Omit<LogEntry, 'id'>) {
  entries = [{ ...e, id: nextId++ }, ...entries].slice(0, MAX_LOG);
  listeners.forEach((fn) => fn());
}

// ---------- token ----------
const TOKEN_KEY = 'marquee_token';
let token: string | null = readToken();

function readToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

export function setToken(t: string | null) {
  token = t;
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* storage unavailable: token lives in memory only */ }
}

export const hasToken = () => token !== null;

// ---------- core request ----------
async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const started = performance.now();
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    record({ method, path, body: redact(body), status: 0, ms: 0, response: 'Network error' });
    throw new ApiError(0, "Can't reach the server. Is the backend running?");
  }

  const data: unknown = res.status === 204 ? null : await res.json().catch(() => null);
  record({ method, path, body: redact(body), status: res.status, ms: Math.round(performance.now() - started), response: data });
  if (!res.ok) throw new ApiError(res.status, errorMessage(data, res.status));
  return data as T;
}

function redact(body: unknown) {
  if (body && typeof body === 'object' && 'password' in body) return { ...body, password: '••••••' };
  return body;
}

function errorMessage(data: unknown, status: number): string {
  const detail = (data as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string') return detail;
  return status >= 500 ? 'Something went wrong on the server.' : `Request failed (${status}).`;
}

const qs = (query?: string) => (query ? `?query=${encodeURIComponent(query)}` : '');

// ---------- routes from the design ----------
export const api = {
  signup: (input: SignupInput) => request<AuthResponse>('POST', '/auth/signup', input),
  login: (email: string, password: string) => request<AuthResponse>('POST', '/auth/login', { email, password }),
  logout: () => request<null>('POST', '/auth/logout'),
  me: () => request<User>('GET', '/auth/me'),

  movies: (query?: string) => request<Movie[]>('GET', `/movies/${qs(query)}`),
  movie: (id: number) => request<MovieDetail>('GET', `/movies/${id}/`),
  theaters: (query?: string) => request<TheaterSummary[]>('GET', `/theaters/${qs(query)}`),
  showings: (movieId: number) => request<Showing[]>('GET', `/theaters/${movieId}/`),

  bookings: () => request<BookingDetail[]>('GET', '/booking/'),
  book: (showing_id: number, quantity: number) => request<Booking[]>('POST', '/booking/', { showing_id, quantity }),
};

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');
