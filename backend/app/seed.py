"""Sample data: 11 movies, 4 theaters, 3 to 8 rooms each, showings for the next 7 days.

Run `python -m app.seed` from backend/ to wipe and reseed the database.
The server also reseeds on startup when the database is empty or every
showing is in the past.
"""
import json
import sqlite3
import sys
from datetime import date, datetime, timedelta

from . import db, movie_details, security

DEMO_EMAIL = "demo@marquee.test"
DEMO_PASSWORD = "popcorn"
DAYS = 7

# name, slug, genre, runtime (min), rating, tagline, demand
MOVIES = [
    ("Night Harbor", "night-harbor", "Thriller", 124, "PG-13", "A ferry captain takes one last crossing before the storm.", 14),
    ("The Glass Orchard", "glass-orchard", "Drama", 112, "PG", "Three sisters come home to save the family orchard.", 6),
    ("Red Comet", "red-comet", "Sci-fi", 141, "PG-13", "It was supposed to pass. It turned around.", 22),
    ("Paper Kingdoms", "paper-kingdoms", "Animation", 98, "G", "A folded fox sets out to unfold the world.", 10),
    ("Low Tide", "low-tide", "Comedy", 106, "PG-13", "Two rival clam diggers. One very small town.", 4),
    ("Saturn's Children", "saturns-children", "Sci-fi", 129, "PG-13", "Born on a ring station, they have never seen rain.", 12),
    ("The Lantern Keeper", "lantern-keeper", "Mystery", 117, "PG-13", "Every night the lighthouse signals. No one has lived there in years.", 9),
    ("Second Serve", "second-serve", "Sports", 109, "PG", "A retired tennis coach finds one last prodigy at a public court.", 7),
    ("Hollow Creek", "hollow-creek", "Horror", 101, "R", "The water rose in spring. Something came up with it.", 11),
    ("Midnight Bodega", "midnight-bodega", "Comedy", 95, "PG-13", "One night shift, one cat, far too many customers.", 8),
    ("Atlas of Us", "atlas-of-us", "Romance", 118, "PG-13", "Two mapmakers keep drawing their way back to each other.", 5),
]

# name, location, movie ids by room
THEATERS = [
    ("Marquee Union Square", "New York, NY 10003", [1, 3, 6]),
    ("Marquee Williamsburg", "Brooklyn, NY 11211", [2, 3, 5]),
    ("Marquee Astoria", "Queens, NY 11106", [1, 4, 5, 7, 8, 9, 10, 11]),
    ("Marquee Hoboken", "Hoboken, NJ 07030", [3, 4, 6]),
]
# Movies that cost the same at every showing, instead of the usual time and theater pricing.
FLAT_PRICES = {"Red Comet": 15.0}
ROOM_SEATS = [120, 90, 64]
START_TIMES = [(12, 30), (15, 45), (19, 0), (22, 15)]


def now_str() -> str:
    return datetime.now().strftime("%Y-%m-%dT%H:%M")


def needs_seed(conn: sqlite3.Connection) -> bool:
    if conn.execute("SELECT COUNT(*) FROM movies").fetchone()[0] == 0:
        return True
    return conn.execute("SELECT COUNT(*) FROM showing WHERE time > ?", (now_str(),)).fetchone()[0] == 0


def run(conn: sqlite3.Connection, today: date | None = None) -> None:
    today = today or date.today()
    conn.execute("BEGIN IMMEDIATE")
    try:
        for table in ("booking", "session", "showing", "room_movie", "room", "theater", "movies", "user"):
            conn.execute(f"DELETE FROM {table}")

        for i, (name, slug, genre, runtime, rating, tagline, _demand) in enumerate(MOVIES, start=1):
            *text, cast = movie_details.DETAILS[name]
            conn.execute(
                "INSERT INTO movies (id, name, image_bucket, genre, runtime_min, rating, tagline, "
                "synopsis, release_date, director, producer, writer, cast_members) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (i, name, f"s3://marquee-posters/{slug}.jpg", genre, runtime, rating, tagline, *text, json.dumps(cast)),
            )

        showings = []  # (id, theater_id, movie_id, time, price, seats)
        room_id = showing_id = 0
        for tid, (name, location, movie_ids) in enumerate(THEATERS, start=1):
            conn.execute("INSERT INTO theater (id, location, name) VALUES (?,?,?)", (tid, location, name))
            for j, mid in enumerate(movie_ids):
                room_id += 1
                conn.execute("INSERT INTO room (id, theater_id, seats) VALUES (?,?,?)", (room_id, tid, ROOM_SEATS[j % len(ROOM_SEATS)]))
                conn.execute("INSERT INTO room_movie (room_id, movie_id) VALUES (?,?)", (room_id, mid))
                for off in range(DAYS):
                    day = today + timedelta(days=off)
                    for h, m in START_TIMES:
                        showing_id += 1
                        t = f"{day.isoformat()}T{h:02d}:{m + j % 3 * 10:02d}"
                        price = (14.5 if h < 17 else 18.5) + (2 if tid == 1 else 0)
                        price = FLAT_PRICES.get(MOVIES[mid - 1][0], price)
                        showings.append((showing_id, tid, mid, t, price, ROOM_SEATS[j % len(ROOM_SEATS)]))
        conn.executemany(
            "INSERT INTO showing (id, theater_id, movie_id, time, price) VALUES (?,?,?,?,?)",
            [s[:5] for s in showings],
        )

        conn.execute(
            "INSERT INTO user (id, email, name, address, password_hash) VALUES (1,?,?,?,?)",
            (DEMO_EMAIL, "Alex Rivera", "120 Ludlow St, New York, NY", security.hash_password(DEMO_PASSWORD)),
        )
        conn.execute(
            "INSERT INTO user (id, email, name, address, password_hash) VALUES (2,?,?,?,?)",
            ("boxoffice@marquee.test", "Box office", "In person", security.hash_password(security.new_token())),
        )

        # Walk-in sales so "popular" and "seats left" have something to show.
        demand = {i: m[6] for i, m in enumerate(MOVIES, start=1)}
        walk_ins = []
        for sid, _tid, mid, t, price, seats in showings:
            n = min(seats - 3, (sid * 37 % 23) + demand[mid])
            if t[:10] > (today + timedelta(days=1)).isoformat():
                n //= 3  # fewer sales further out
            walk_ins += [(2, sid, price)] * n
        conn.executemany("INSERT INTO booking (user_id, showing_id, status, price_paid) VALUES (?,?,'confirmed',?)", walk_ins)

        # The demo account has 2 tickets for Red Comet tomorrow evening at Union Square.
        tomorrow = (today + timedelta(days=1)).isoformat()
        demo_show = next(s for s in showings if s[2] == 3 and s[1] == 1 and s[3].startswith(f"{tomorrow}T19"))
        conn.executemany("INSERT INTO booking (user_id, showing_id, status, purchased_at, price_paid) VALUES (1,?,'confirmed',?,?)",
                         [(demo_show[0], datetime.now().isoformat(timespec="microseconds"), demo_show[4])] * 2)
        conn.execute("COMMIT")
    except Exception:
        conn.execute("ROLLBACK")
        raise


if __name__ == "__main__":
    path = sys.argv[1] if len(sys.argv) > 1 else db.DEFAULT_PATH
    c = db.connect(path)
    db.init(c)
    run(c)
    print(f"Seeded {path}")
