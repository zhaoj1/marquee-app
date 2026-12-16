from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app import db
from app.main import create_app
from app.seed import DEMO_EMAIL, DEMO_PASSWORD


@pytest.fixture()
def client(tmp_path):
    path = str(tmp_path / "test.db")
    with TestClient(create_app(path)) as c:
        c.db_path = path
        yield c


def login(client, email=DEMO_EMAIL, password=DEMO_PASSWORD):
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def future_showing(client, movie_id=1, min_seats=1):
    now = datetime.now().strftime("%Y-%m-%dT%H:%M")
    shows = client.get(f"/api/theaters/{movie_id}/").json()
    return next(s for s in shows if s["time"] > now and s["seats_left"] >= min_seats)


def test_movies_sorted_by_popularity(client):
    movies = client.get("/api/movies/").json()
    assert len(movies) == 11
    assert [m["booked"] for m in movies] == sorted((m["booked"] for m in movies), reverse=True)
    assert {"id", "name", "image_bucket"} <= movies[0].keys()


def test_movie_search(client):
    r = client.get("/api/movies/", params={"query": "comet"}).json()
    assert [m["name"] for m in r] == ["Red Comet"]
    assert client.get("/api/movies/", params={"query": "zzz"}).json() == []


def test_theater_search_by_location(client):
    r = client.get("/api/theaters/", params={"query": "brooklyn"}).json()
    assert [t["name"] for t in r] == ["Marquee Williamsburg"]
    assert r[0]["screens"] == 3 and r[0]["now_playing"] == [2, 3, 5]


def test_showings_for_movie(client):
    shows = client.get("/api/theaters/3/").json()
    assert shows and all(s["movie_id"] == 3 for s in shows)
    assert {"seats_left", "price", "theater"} <= shows[0].keys()
    assert client.get("/api/theaters/999/").status_code == 404


def test_booking_requires_auth(client):
    assert client.get("/api/booking/").status_code == 401
    assert client.post("/api/booking/", json={"showing_id": 1, "quantity": 1}).status_code == 401


def test_login_book_and_list(client):
    h = login(client)
    before = client.get("/api/booking/", headers=h).json()
    assert len(before) == 2  # seeded demo tickets
    show = future_showing(client, min_seats=3)
    r = client.post("/api/booking/", json={"showing_id": show["id"], "quantity": 3}, headers=h)
    assert r.status_code == 201 and len(r.json()) == 3
    after = client.get("/api/booking/", headers=h).json()
    assert len(after) == 5
    again = next(s for s in client.get("/api/theaters/1/").json() if s["id"] == show["id"])
    assert again["seats_left"] == show["seats_left"] - 3


def test_bad_login(client):
    r = client.post("/api/auth/login", json={"email": DEMO_EMAIL, "password": "nope"})
    assert r.status_code == 401


def test_signup_validation_and_duplicates(client):
    r = client.post("/api/auth/signup", json={"name": "Sam", "email": "not-an-email", "password": "secret1"})
    assert r.status_code == 422 and r.json()["detail"].startswith("Email")
    r = client.post("/api/auth/signup", json={"name": "Sam", "email": "sam@example.com", "password": "123"})
    assert r.status_code == 422 and r.json()["detail"].startswith("Password")
    ok = client.post("/api/auth/signup", json={"name": "Sam", "email": "Sam@Example.com", "password": "secret1"})
    assert ok.status_code == 201 and ok.json()["user"]["email"] == "sam@example.com"
    dup = client.post("/api/auth/signup", json={"name": "Sam", "email": "sam@example.com", "password": "secret1"})
    assert dup.status_code == 409


def test_me_and_logout(client):
    h = login(client)
    assert client.get("/api/auth/me", headers=h).json()["email"] == DEMO_EMAIL
    assert client.post("/api/auth/logout", headers=h).status_code == 204
    assert client.get("/api/auth/me", headers=h).status_code == 401


def test_cannot_overbook(client):
    h = login(client)
    show = future_showing(client)
    conn = db.connect(client.db_path)
    conn.executemany("INSERT INTO booking (user_id, showing_id, status) VALUES (2, ?, 'confirmed')",
                     [(show["id"],)] * (show["seats_left"] - 1))
    conn.close()
    r = client.post("/api/booking/", json={"showing_id": show["id"], "quantity": 2}, headers=h)
    assert r.status_code == 409 and "1 seats left" in r.json()["detail"]
    assert client.post("/api/booking/", json={"showing_id": show["id"], "quantity": 1}, headers=h).status_code == 201
    r = client.post("/api/booking/", json={"showing_id": show["id"], "quantity": 1}, headers=h)
    assert r.status_code == 409 and "sold out" in r.json()["detail"]


def test_cannot_book_past_showing(client):
    h = login(client)
    past = (datetime.now() - timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M")
    conn = db.connect(client.db_path)
    sid = conn.execute("INSERT INTO showing (theater_id, movie_id, time, price) VALUES (1, 1, ?, 10)", (past,)).lastrowid
    conn.close()
    r = client.post("/api/booking/", json={"showing_id": sid, "quantity": 1}, headers=h)
    assert r.status_code == 409


def test_quantity_limits(client):
    h = login(client)
    show = future_showing(client, min_seats=9)
    book = lambda n: client.post("/api/booking/", json={"showing_id": show["id"], "quantity": n}, headers=h)
    r = book(0)
    assert r.status_code == 422 and r.json()["detail"].startswith("Quantity")
    assert book(show["seats_left"] + 1).status_code == 409
    r = book(9)  # no per-order cap, only the seats left
    assert r.status_code == 201 and len(r.json()) == 9
