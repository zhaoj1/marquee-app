import { useState } from 'react';

interface Props { value: number; max: number; disabled?: boolean; onChange: (n: number) => void }

// Ticket count: step with − / +, or type it. Always reports a whole number from 1 to max.
export function QuantityPicker({ value, max, disabled = false, onChange }: Props) {
  // What's in the box while typing, so it can be empty for a moment.
  const [draft, setDraft] = useState<string | null>(null);
  const set = (n: number) => { setDraft(null); onChange(n); };

  return (
    <div className="qty">
      <button type="button" aria-label="One fewer ticket" disabled={disabled || value <= 1} onClick={() => set(value - 1)}>−</button>
      <input type="number" inputMode="numeric" min={1} max={max} aria-label="Number of tickets" disabled={disabled}
        value={draft ?? value}
        onChange={(e) => {
          const n = Math.floor(Number(e.target.value));
          setDraft(n > max ? null : e.target.value);
          if (n >= 1) onChange(Math.min(n, max));
        }}
        onBlur={() => setDraft(null)} />
      <button type="button" aria-label="One more ticket" disabled={disabled || value >= max} onClick={() => set(value + 1)}>+</button>
      <span>{value === 1 ? 'ticket' : 'tickets'}</span>
    </div>
  );
}
