"""Request and response models."""
import re
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _strip(v):
    return v.strip() if isinstance(v, str) else v


# ---------- auth ----------
class SignupIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: str = Field(max_length=254)
    address: str = Field(default="", max_length=300)
    password: str = Field(min_length=6, max_length=200)

    _strip_fields = field_validator("name", "address", "email", mode="before")(_strip)

    @field_validator("email")
    @classmethod
    def valid_email(cls, v: str) -> str:
        v = v.lower()
        if not EMAIL_RE.match(v):
            raise ValueError("enter a valid email address")
        return v


class LoginIn(BaseModel):
    email: str
    password: str

    @field_validator("email", mode="before")
    @classmethod
    def norm_email(cls, v):
        return v.strip().lower() if isinstance(v, str) else v


class UserOut(BaseModel):
    id: int
    email: str
    name: str
    address: str


class AuthOut(BaseModel):
    token: str
    user: UserOut


# ---------- catalog ----------
class MovieBase(BaseModel):
    id: int
    name: str
    image_bucket: str
    genre: str
    runtime_min: int
    rating: str
    tagline: str


class MovieDetail(MovieBase):
    synopsis: str
    release_date: str  # 'YYYY-MM-DD'
    director: str
    producer: str
    writer: str
    cast_members: list[str]


class MovieOut(MovieBase):
    booked: int  # confirmed tickets across all showings, used for "popular"


class TheaterOut(BaseModel):
    id: int
    name: str
    location: str


class TheaterSummary(TheaterOut):
    screens: int
    now_playing: list[int]  # movie ids


class ShowingBase(BaseModel):
    id: int
    theater_id: int
    movie_id: int
    time: str
    price: float


class ShowingOut(ShowingBase):
    seats_left: int
    theater: TheaterOut


# ---------- booking ----------
class BookingIn(BaseModel):
    showing_id: int
    quantity: int = Field(default=1, ge=1)


class BookingOut(BaseModel):
    id: int
    user_id: int
    showing_id: int
    status: Literal["confirmed", "cancelled"]
    purchased_at: Optional[str] = None  # local time; None for tickets bought before it was recorded
    price_paid: Optional[float] = None  # per ticket, at the time of purchase


class BookingDetail(BookingOut):
    showing: ShowingBase
    movie: MovieBase
    theater: TheaterOut
