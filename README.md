# Marquee: movie theater booking app

A full-stack version of the movie theater design: a **Python (FastAPI + SQLite)** backend and a **TypeScript (React + Vite)** frontend.

```
marquee-app/
├── backend/            FastAPI API, SQLite database, seed data, tests
│   ├── app/
│   │   ├── main.py     routes
│   │   ├── db.py       schema + connection
│   │   ├── schemas.py  request/response models
│   │   ├── security.py password hashing + session tokens
│   │   └── seed.py     sample movies, theaters, showings
│   └── tests/test_api.py
└── frontend/           React + TypeScript UI
    └── src/
        ├── api.ts      typed client for every route
        ├── types.ts    mirrors backend schemas
        ├── auth.tsx    session + sign-in / sign-up modal
        ├── pages/      Home, MoviePage (Showtimes and Details tabs), Checkout, Booked, Theaters, Tickets, Profile
        └── components/ Header, Poster, MovieCarousel, QuantityPicker, TicketStub, TicketModal, BookingModal, ApiLog
```

## Run it

These steps are for macOS. You need Python 3.10+ and Node 18+.

**0. Install Python and Node** (once)

Check what you already have in Terminal:

```bash
python3 --version
node --version
npm --version
```

If either is missing or too old, install it with the macOS installers from [python.org](https://www.python.org/downloads/macos/) and [nodejs.org](https://nodejs.org/en/download), or with [Homebrew](https://brew.sh):

```bash
brew install python node
```

Then open a new terminal and check the versions again. The `python3` that comes with Apple's Command Line Tools can be older than 3.10.

**1. Backend** (terminal 1)

From the `marquee-app` folder:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API runs at http://localhost:8000, with docs at http://localhost:8000/docs. The first start creates `backend/marquee.db` and fills it with sample data.

The next time, you only need `cd backend`, `source .venv/bin/activate` and the `uvicorn` command.

**2. Frontend** (terminal 2)

Open a second terminal tab (⌘T) and go to the `marquee-app` folder:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to the backend on port 8000.

To stop either server, press Control+C in its terminal.

On Windows, use `python` instead of `python3`, and activate the environment with `.venv\Scripts\activate`.

**Demo login:** `demo@marquee.test` / `popcorn`. This account already has 2 tickets booked for tomorrow.

## Tests and checks

```bash
cd backend && pytest               # 17 API tests
cd frontend && npm run build       # type-check + production build
```

Reseed the database at any time with `python -m app.seed`, run from `backend/`. The server also reseeds by itself on startup when every showing is in the past.

## Functional requirements → routes

| Requirement | Route |
|---|---|
| User can create an account | `POST /api/auth/signup` |
| User can log in | `POST /api/auth/login` (also `POST /api/auth/logout`, `GET /api/auth/me`) |
| Browse popular movies | `GET /api/movies/` (sorted by confirmed bookings) |
| See a movie's synopsis, cast and credits | `GET /api/movies/{movie_id}/` |
| Search for a movie by name | `GET /api/movies/?query=` |
| Get showings for a movie | `GET /api/theaters/{movie_id}/` |
| Search for a theater by location or name | `GET /api/theaters/?query=` |
| Book a ticket for a movie | `POST /api/booking/` `{showing_id, quantity}` |
| User can see their tickets | `GET /api/booking/` |

The two `POST auth` routes on the board are split into `/auth/signup` and `/auth/login`.

## Data model

| Table | Columns |
|---|---|
| user | id, email, name, address, password_hash |
| movies | id, name, image_bucket, *genre, runtime_min, rating, tagline, synopsis, release_date, director, producer, writer, cast_members* |
| theater | id, location, name |
| showing | id, theater_id, movie_id, time, price |
| room | id, theater_id, seats |
| room_movie | id, room_id, movie_id |
| booking | id, user_id, showing_id, status, *purchased_at, price_paid* |
| session | token_hash, user_id, expires_at |

The columns in italics and the `session` table are additions to the board's model. `roomMovie` is named `room_movie` in SQL.

## Design notes

- **Seats left** = the capacity of the room that `room_movie` links to the movie in that theater, minus the confirmed bookings for the showing. Because `showing` has no `room_id`, this breaks if one theater plays the same movie in two rooms. Adding `showing.room_id` fixes that and lets you drop `room_movie`.
- **No overbooking:** `POST /booking/` runs inside `BEGIN IMMEDIATE`. That takes the write lock before counting seats, so two requests can't both take the last seats. On Postgres you'd use `SELECT … FOR UPDATE` on the showing row, or a seat-level unique constraint.
- **One row per ticket:** `booking` has no quantity or seat number, so booking 3 tickets inserts 3 rows. For assigned seating, add a `seat` column with `UNIQUE(showing_id, seat)`.
- **Auth and PII:** passwords are hashed with PBKDF2-SHA256. Session tokens are random, and only their SHA-256 hash is stored. Sessions expire after 7 days. `email` and `address` are PII, so in production encrypt them at rest, limit who can read the user table, and serve over HTTPS only.
- **Posters:** `image_bucket` holds an S3 path. Until real images exist, `Poster.tsx` draws a placeholder for each movie. Swap in an `<img>` with a signed URL later.
- **Duplicate calls in dev:** in development, React StrictMode runs effects twice, so the API calls panel shows some requests twice. Production builds don't.
