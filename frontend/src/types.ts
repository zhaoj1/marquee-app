// Mirrors backend/app/schemas.py

export interface User {
  id: number;
  email: string;
  name: string;
  address: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface SignupInput {
  name: string;
  email: string;
  address: string;
  password: string;
}

export interface MovieBase {
  id: number;
  name: string;
  image_bucket: string;
  genre: string;
  runtime_min: number;
  rating: string;
  tagline: string;
}

export interface MovieDetail extends MovieBase {
  synopsis: string;
  release_date: string; // 'YYYY-MM-DD'
  director: string;
  producer: string;
  writer: string;
  cast_members: string[];
}

export interface Movie extends MovieBase {
  booked: number;
}

export interface Theater {
  id: number;
  name: string;
  location: string;
}

export interface TheaterSummary extends Theater {
  screens: number;
  now_playing: number[];
}

export interface ShowingBase {
  id: number;
  theater_id: number;
  movie_id: number;
  time: string; // local 'YYYY-MM-DDTHH:MM'
  price: number;
}

export interface Showing extends ShowingBase {
  seats_left: number;
  theater: Theater;
}

export interface Booking {
  id: number;
  user_id: number;
  showing_id: number;
  status: 'confirmed' | 'cancelled';
  purchased_at: string | null; // local time; null if bought before it was recorded
  price_paid: number; // per ticket, at the time of purchase
}

export interface BookingDetail extends Booking {
  showing: ShowingBase;
  movie: MovieBase;
  theater: Theater;
}
