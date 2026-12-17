"""Marquee API.

Routes (all under /api), matching the design board:
    POST /auth/signup            create an account
    POST /auth/login             log in
    POST /auth/logout            end the session
    GET  /auth/me                current user (restores a session on reload)
    GET  /movies/?query=         all movies, most booked first; optional name search
    GET  /movies/{id}/           one movie with synopsis, cast and credits
    GET  /theaters/?query=       all theaters; optional location/name search
    GET  /theaters/{movie_id}/   showings for a movie, with seats left
    GET  /booking/               the signed-in user's bookings
    POST /booking/               book tickets for a showing
"""
import json
import os
import sqlite3
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import db, schemas, security, seed

SESSION_DAYS = 7
router = APIRouter()


def now_str() -> str:
    return datetime.now().strftime("%Y-%m-%dT%H:%M")


# ---------- dependencies ----------
def get_conn(request: Request):
    conn = db.connect(request.app.state.db_path)
    try:
        yield conn
    finally:
        conn.close()


def _bearer(authorization: Optional[str]) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Sign in required.")
    return authorization[7:].strip()


def current_user(authorization: Optional[str] = Header(None), conn: sqlite3.Connection = Depends(get_conn)) -> dict:
    token = _bearer(authorization)
    row = conn.execute(
        """SELECT u.id, u.email, u.name, u.address FROM session s JOIN user u ON u.id = s.user_id
           WHERE s.token_hash = ? AND s.expires_at > ?""",
        (security.hash_token(token), now_str()),
    ).fetchone()
    if not row:
        raise HTTPException(401, "Your session has expired. Sign in again.")
    return dict(row)


# ---------- shared SQL ----------
# showing has no room_id, so capacity comes from the room in the same theater
# that roomMovie links to this movie.
SEATS_LEFT_SQL = """(
    COALESCE((SELECT MIN(r.seats) FROM room_movie rm JOIN room r ON r.id = rm.room_id
              WHERE rm.movie_id = s.movie_id AND r.theater_id = s.theater_id), 0)
  - (SELECT COUNT(*) FROM booking b WHERE b.showing_id = s.id AND b.status = 'confirmed')
)"""

MOVIE_COLS = "m.id, m.name, m.image_bucket, m.genre, m.runtime_min, m.rating, m.tagline"


def _start_session(conn: sqlite3.Connection, user_id: int) -> dict:
    token = security.new_token()
    expires = (datetime.now() + timedelta(days=SESSION_DAYS)).strftime("%Y-%m-%dT%H:%M")
    conn.execute("INSERT INTO session (token_hash, user_id, expires_at) VALUES (?,?,?)",
                 (security.hash_token(token), user_id, expires))
    user = conn.execute("SELECT id, email, name, address FROM user WHERE id = ?", (user_id,)).fetchone()
    return {"token": token, "user": dict(user)}


# ---------- auth ----------
@router.post("/auth/signup", response_model=schemas.AuthOut, status_code=201)
def signup(body: schemas.SignupIn, conn: sqlite3.Connection = Depends(get_conn)):
    try:
        cur = conn.execute(
            "INSERT INTO user (email, name, address, password_hash) VALUES (?,?,?,?)",
            (body.email, body.name, body.address, security.hash_password(body.password)),
        )
    except sqlite3.IntegrityError:
        raise HTTPException(409, "An account with that email already exists.")
    return _start_session(conn, cur.lastrowid)


@router.post("/auth/login", response_model=schemas.AuthOut)
def login(body: schemas.LoginIn, conn: sqlite3.Connection = Depends(get_conn)):
    row = conn.execute("SELECT id, password_hash FROM user WHERE email = ?", (body.email,)).fetchone()
    if not row or not security.verify_password(body.password, row["password_hash"]):
        raise HTTPException(401, "That email and password don't match.")
    return _start_session(conn, row["id"])


@router.post("/auth/logout", status_code=204)
def logout(authorization: Optional[str] = Header(None), conn: sqlite3.Connection = Depends(get_conn)):
    conn.execute("DELETE FROM session WHERE token_hash = ?", (security.hash_token(_bearer(authorization)),))
    return Response(status_code=204)


@router.get("/auth/me", response_model=schemas.UserOut)
def me(user: dict = Depends(current_user)):
    return user


# ---------- movies ----------
@router.get("/movies/", response_model=list[schemas.MovieOut])
def list_movies(query: str = "", conn: sqlite3.Connection = Depends(get_conn)):
    q = query.strip()
    sql = f"""SELECT {MOVIE_COLS},
                (SELECT COUNT(*) FROM booking b JOIN showing s ON s.id = b.showing_id
                 WHERE s.movie_id = m.id AND b.status = 'confirmed') AS booked
              FROM movies m"""
    params: tuple = ()
    if q:
        sql += " WHERE instr(lower(m.name), lower(?)) > 0"
        params = (q,)
    sql += " ORDER BY booked DESC, m.name"
    return [dict(r) for r in conn.execute(sql, params)]


@router.get("/movies/{movie_id}/", response_model=schemas.MovieDetail)
def get_movie(movie_id: int, conn: sqlite3.Connection = Depends(get_conn)):
    row = conn.execute(
        f"SELECT {MOVIE_COLS}, m.synopsis, m.release_date, m.director, m.producer, m.writer, m.cast_members "
        "FROM movies m WHERE m.id = ?", (movie_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Movie not found.")
    return {**dict(row), "cast_members": json.loads(row["cast_members"] or "[]")}


# ---------- theaters ----------
@router.get("/theaters/", response_model=list[schemas.TheaterSummary])
def list_theaters(query: str = "", conn: sqlite3.Connection = Depends(get_conn)):
    q = query.strip()
    sql = "SELECT t.id, t.name, t.location, (SELECT COUNT(*) FROM room r WHERE r.theater_id = t.id) AS screens FROM theater t"
    params: tuple = ()
    if q:
        sql += " WHERE instr(lower(t.name || ' ' || t.location), lower(?)) > 0"
        params = (q,)
    theaters = [dict(r, now_playing=[]) for r in conn.execute(sql + " ORDER BY t.name", params)]
    by_id = {t["id"]: t for t in theaters}
    for r in conn.execute(
        "SELECT DISTINCT r.theater_id, rm.movie_id FROM room_movie rm JOIN room r ON r.id = rm.room_id ORDER BY rm.movie_id"
    ):
        if r["theater_id"] in by_id:
            by_id[r["theater_id"]]["now_playing"].append(r["movie_id"])
    return theaters


@router.get("/theaters/{movie_id}/", response_model=list[schemas.ShowingOut])
def showings_for_movie(movie_id: int, conn: sqlite3.Connection = Depends(get_conn)):
    if not conn.execute("SELECT 1 FROM movies WHERE id = ?", (movie_id,)).fetchone():
        raise HTTPException(404, "Movie not found.")
    start_of_today = datetime.now().strftime("%Y-%m-%dT00:00")
    rows = conn.execute(
        f"""SELECT s.id, s.theater_id, s.movie_id, s.time, s.price, {SEATS_LEFT_SQL} AS seats_left,
                   t.name AS t_name, t.location AS t_location
            FROM showing s JOIN theater t ON t.id = s.theater_id
            WHERE s.movie_id = ? AND s.time >= ?
            ORDER BY s.time, t.name""",
        (movie_id, start_of_today),
    )
    return [
        {**{k: r[k] for k in ("id", "theater_id", "movie_id", "time", "price", "seats_left")},
         "theater": {"id": r["theater_id"], "name": r["t_name"], "location": r["t_location"]}}
        for r in rows
    ]


# ---------- booking ----------
@router.get("/booking/", response_model=list[schemas.BookingDetail])
def list_bookings(user: dict = Depends(current_user), conn: sqlite3.Connection = Depends(get_conn)):
    rows = conn.execute(
        f"""SELECT b.id, b.user_id, b.showing_id, b.status,
                   s.theater_id, s.movie_id, s.time, s.price,
                   {MOVIE_COLS}, t.name AS t_name, t.location AS t_location, b.purchased_at, b.price_paid
            FROM booking b
            JOIN showing s ON s.id = b.showing_id
            JOIN movies m  ON m.id = s.movie_id
            JOIN theater t ON t.id = s.theater_id
            WHERE b.user_id = ?
            ORDER BY s.time, b.id""",
        (user["id"],),
    )
    out = []
    for r in rows:
        out.append({
            "id": r[0], "user_id": r["user_id"], "showing_id": r["showing_id"], "status": r["status"],
            "purchased_at": r["purchased_at"], "price_paid": r["price_paid"],
            "showing": {"id": r["showing_id"], "theater_id": r["theater_id"], "movie_id": r["movie_id"],
                        "time": r["time"], "price": r["price"]},
            "movie": {"id": r["movie_id"], "name": r["name"], "image_bucket": r["image_bucket"], "genre": r["genre"],
                      "runtime_min": r["runtime_min"], "rating": r["rating"], "tagline": r["tagline"]},
            "theater": {"id": r["theater_id"], "name": r["t_name"], "location": r["t_location"]},
        })
    return out


@router.post("/booking/", response_model=list[schemas.BookingOut], status_code=201)
def create_booking(body: schemas.BookingIn, user: dict = Depends(current_user),
                   conn: sqlite3.Connection = Depends(get_conn)):
    # BEGIN IMMEDIATE takes the write lock before we count seats, so two
    # requests can't both see the last seats as free and overbook the room.
    conn.execute("BEGIN IMMEDIATE")
    try:
        s = conn.execute(f"SELECT s.id, s.time, s.price, {SEATS_LEFT_SQL} AS seats_left FROM showing s WHERE s.id = ?",
                         (body.showing_id,)).fetchone()
        if not s:
            raise HTTPException(404, "Showing not found.")
        if s["time"] <= now_str():
            raise HTTPException(409, "This showing has already started.")
        if s["seats_left"] < body.quantity:
            raise HTTPException(409, "This showing is sold out." if s["seats_left"] <= 0
                                else f"Only {s['seats_left']} seats left for this showing.")
        # One timestamp for the whole order: it's what tells purchases apart.
        bought = datetime.now().isoformat(timespec="microseconds")
        ids = [conn.execute("INSERT INTO booking (user_id, showing_id, status, purchased_at, price_paid) "
                            "VALUES (?,?,'confirmed',?,?)",
                            (user["id"], s["id"], bought, s["price"])).lastrowid for _ in range(body.quantity)]
        conn.execute("COMMIT")
    except Exception:
        conn.execute("ROLLBACK")
        raise
    return [{"id": i, "user_id": user["id"], "showing_id": s["id"], "status": "confirmed",
             "purchased_at": bought, "price_paid": s["price"]} for i in ids]


# ---------- app ----------
FIELD_LABELS = {"name": "Name", "email": "Email", "address": "Address", "password": "Password",
                "quantity": "Quantity", "showing_id": "Showing"}


async def validation_error(_request: Request, exc: RequestValidationError):
    err = exc.errors()[0]
    field = str(err["loc"][-1]) if err.get("loc") else ""
    msg = err["msg"].removeprefix("Value error, ")
    label = FIELD_LABELS.get(field, field)
    return JSONResponse(status_code=422, content={"detail": f"{label}: {msg}" if label else msg})


def create_app(db_path: Optional[str] = None) -> FastAPI:
    path = db_path or os.environ.get("MARQUEE_DB") or db.DEFAULT_PATH

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        conn = db.connect(path)
        db.init(conn)
        if seed.needs_seed(conn):
            seed.run(conn)
        conn.close()
        yield

    app = FastAPI(title="Marquee API", version="1.0.0", lifespan=lifespan)
    app.state.db_path = path
    app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"],
                       allow_methods=["*"], allow_headers=["*"])
    app.add_exception_handler(RequestValidationError, validation_error)
    app.include_router(router, prefix="/api")
    return app


app = create_app()
