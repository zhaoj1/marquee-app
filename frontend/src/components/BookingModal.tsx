import { useEffect, useRef } from 'react';
import { fmtDay, fmtTime, money } from '../format';
import type { Showing } from '../types';
import { QuantityPicker } from './QuantityPicker';

interface Props {
  movieName: string;
  showing: Showing;
  qty: number;
  max: number;
  signedIn: boolean;
  ready: boolean; // false while a saved session is still being checked
  onQty: (n: number) => void;
  onReview: () => void;
  onClose: () => void;
}

// Pick how many tickets for the chosen showtime, then go on to review the order.
export function BookingModal({ movieName, showing, qty, max, signedIn, ready, onQty, onReview, onClose }: Props) {
  const close = useRef<HTMLButtonElement>(null);

  // Focus moves into the modal, and back to the showtime when it closes.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    return () => opener?.focus();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div id="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal booking" role="dialog" aria-modal="true" aria-labelledby="booking-title">
        <button ref={close} className="x" type="button" aria-label="Close" onClick={onClose}>×</button>
        <h2 id="booking-title">Book tickets</h2>
        <div className="ticket-top">
          <h3>{movieName}</h3>
          <p>{showing.theater.name}</p>
          <p>{fmtDay(showing.time)} · {fmtTime(showing.time)}</p>
        </div>
        <p>{money(showing.price)} per ticket · {showing.seats_left} seats left</p>
        <QuantityPicker value={qty} max={max} onChange={onQty} />
        <div className="total"><span>Total</span><b>{money(showing.price * qty)}</b></div>
        <button className="btn gold" type="button" disabled={!ready || showing.seats_left <= 0} onClick={onReview}>
          {signedIn || !ready ? 'Review order' : 'Sign in to book'}
        </button>
      </div>
    </div>
  );
}
