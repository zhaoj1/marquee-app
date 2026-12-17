"""SQLite connection and schema.

Tables follow the data model from the design board (user, movies, theater,
showing, room, roomMovie, booking), each with its own id. Two additions:
`session` holds login tokens, and `movies` carries a few display columns.
"""
import json
import os
import sqlite3

from .movie_details import COLUMNS as DETAIL_COLUMNS, DETAILS

DEFAULT_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "marquee.db")

SCHEMA = """
CREATE TABLE IF NOT EXISTS user (
    id            INTEGER PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name          TEXT NOT NULL,
    address       TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS session (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS movies (
    id           INTEGER PRIMARY KEY,
    name         TEXT NOT NULL,
    image_bucket TEXT NOT NULL,
    genre        TEXT NOT NULL DEFAULT '',
    runtime_min  INTEGER NOT NULL DEFAULT 0,
    rating       TEXT NOT NULL DEFAULT '',
    tagline      TEXT NOT NULL DEFAULT '',
    synopsis     TEXT NOT NULL DEFAULT '',
    release_date TEXT NOT NULL DEFAULT '',   -- 'YYYY-MM-DD'
    director     TEXT NOT NULL DEFAULT '',
    producer     TEXT NOT NULL DEFAULT '',
    writer       TEXT NOT NULL DEFAULT '',
    cast_members TEXT NOT NULL DEFAULT '[]'  -- JSON list of names
);

CREATE TABLE IF NOT EXISTS theater (
    id       INTEGER PRIMARY KEY,
    location TEXT NOT NULL,
    name     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS room (
    id         INTEGER PRIMARY KEY,
    theater_id INTEGER NOT NULL REFERENCES theater(id) ON DELETE CASCADE,
    seats      INTEGER NOT NULL CHECK (seats > 0)
);

CREATE TABLE IF NOT EXISTS room_movie (
    id       INTEGER PRIMARY KEY,
    room_id  INTEGER NOT NULL REFERENCES room(id) ON DELETE CASCADE,
    movie_id INTEGER NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
    UNIQUE (room_id, movie_id)
);

CREATE TABLE IF NOT EXISTS showing (
    id         INTEGER PRIMARY KEY,
    theater_id INTEGER NOT NULL REFERENCES theater(id) ON DELETE CASCADE,
    movie_id   INTEGER NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
    time       TEXT NOT NULL,          -- local time, 'YYYY-MM-DDTHH:MM'
    price      REAL NOT NULL CHECK (price >= 0)
);

CREATE TABLE IF NOT EXISTS booking (
    id         INTEGER PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    showing_id INTEGER NOT NULL REFERENCES showing(id) ON DELETE CASCADE,
    status     TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
    purchased_at TEXT,             -- local time of the order; NULL if never recorded
    price_paid   REAL              -- what this ticket cost when it was bought
);

CREATE INDEX IF NOT EXISTS idx_showing_movie   ON showing(movie_id, time);
CREATE INDEX IF NOT EXISTS idx_showing_theater ON showing(theater_id);
CREATE INDEX IF NOT EXISTS idx_booking_showing ON booking(showing_id, status);
CREATE INDEX IF NOT EXISTS idx_booking_user    ON booking(user_id);
CREATE INDEX IF NOT EXISTS idx_room_theater    ON room(theater_id);
"""


def connect(path: str) -> sqlite3.Connection:
    # isolation_level=None: autocommit by default; multi-statement writes use
    # explicit BEGIN ... COMMIT so we control locking (see create_booking).
    conn = sqlite3.connect(path, isolation_level=None, check_same_thread=False, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


def init(conn: sqlite3.Connection) -> None:
    conn.executescript(SCHEMA)
    # CREATE TABLE IF NOT EXISTS leaves older databases as they were, so add newer columns here.
    columns = {c["name"] for c in conn.execute("PRAGMA table_info(booking)")}
    if "purchased_at" not in columns:
        conn.execute("ALTER TABLE booking ADD COLUMN purchased_at TEXT")
    if "price_paid" not in columns:
        # Showing prices haven't changed since these were bought, so they're what was paid.
        conn.execute("BEGIN IMMEDIATE")
        conn.execute("ALTER TABLE booking ADD COLUMN price_paid REAL")
        conn.execute("UPDATE booking SET price_paid = (SELECT price FROM showing WHERE showing.id = booking.showing_id)")
        conn.execute("COMMIT")

    movie_columns = {c["name"] for c in conn.execute("PRAGMA table_info(movies)")}
    for col in DETAIL_COLUMNS:
        if col not in movie_columns:
            conn.execute(f"ALTER TABLE movies ADD COLUMN {col} TEXT NOT NULL DEFAULT '{'[]' if col == 'cast_members' else ''}'")
    # Fill in movies that were added before the details existed; ones that have details are left alone.
    for name, (*text, cast) in DETAILS.items():
        conn.execute(
            f"UPDATE movies SET {', '.join(f'{c} = ?' for c in DETAIL_COLUMNS)} WHERE name = ? AND synopsis = ''",
            (*text, json.dumps(cast), name),
        )
