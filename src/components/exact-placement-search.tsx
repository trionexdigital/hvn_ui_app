"use client";

import { useRef } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, X } from 'lucide-react';

const LEN = 10;

/** Build the 10 box values (digit or '') from a placement string. */
const parseBoxes = (p: string): string[] => {
  const arr = Array(LEN).fill('');
  for (let i = 0; i < Math.min(p?.length || 0, LEN); i++) {
    const c = p[i];
    if (c >= '0' && c <= '9') arr[i] = c;
  }
  return arr;
};

/** Build the placement string ('_' = empty box) from the 10 box values. Empty if no digit set. */
const buildValue = (boxes: string[]): string =>
  boxes.some(b => b !== '') ? boxes.map(b => (b === '' ? '_' : b)).join('') : '';

type Props = {
  /** Placement string: digits at fixed positions, '_' for "any". Empty = no constraint. */
  value: string;
  onChange: (value: string) => void;
  onSearch?: () => void;
};

/**
 * Exact-digit-placement search bar: a row of 10 boxes (one per digit position).
 * Fill a box to require that digit at that position; leave it empty to allow any digit.
 */
export function ExactPlacementSearch({ value, onChange, onSearch }: Props) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const boxes = parseBoxes(value);

  const setBox = (i: number, raw: string) => {
    const v = raw.replace(/\D/g, '').slice(-1); // keep only the latest digit typed
    const next = parseBoxes(value);
    next[i] = v;
    onChange(buildValue(next));
    if (v && i < LEN - 1) refs.current[i + 1]?.focus();
  };

  const onKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !boxes[i] && i > 0) {
      refs.current[i - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && i > 0) {
      refs.current[i - 1]?.focus();
    } else if (e.key === 'ArrowRight' && i < LEN - 1) {
      refs.current[i + 1]?.focus();
    } else if (e.key === 'Enter') {
      onSearch?.();
    }
  };

  const onPaste = (i: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    const digits = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!digits) return;
    e.preventDefault();
    const next = parseBoxes(value);
    for (let k = 0; k < digits.length && i + k < LEN; k++) next[i + k] = digits[k];
    onChange(buildValue(next));
    refs.current[Math.min(i + digits.length, LEN - 1)]?.focus();
  };

  return (
    <div
      role="group"
      aria-label="Exact digit placement search"
      className="mb-3 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border bg-card px-2.5 py-2 sm:px-3"
    >
      <div className="flex min-w-0 basis-full flex-wrap items-baseline gap-x-2 lg:basis-auto lg:flex-col">
        <span className="text-sm font-medium leading-tight">Exact digit placement</span>
        <span className="text-xs text-muted-foreground">Leave other boxes blank.</span>
      </div>
      <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto lg:flex-1">
        <div className="grid w-full min-w-0 max-w-[21rem] grid-cols-10 gap-1 sm:flex-[1_1_18rem]">
          {boxes.map((b, i) => (
            <Input
              key={i}
              ref={(el) => { refs.current[i] = el; }}
              value={b}
              inputMode="numeric"
              maxLength={1}
              aria-label={`Digit position ${i + 1}`}
              onChange={(e) => setBox(i, e.target.value)}
              onKeyDown={(e) => onKeyDown(i, e)}
              onPaste={(e) => onPaste(i, e)}
              className="h-9 px-0 py-0 text-center text-base font-semibold tabular-nums focus-visible:ring-offset-0 md:h-8 md:text-sm"
            />
          ))}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:ml-0">
          <Button type="button" size="sm" onClick={() => onSearch?.()}>
            <Search aria-hidden="true" /> Search
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')} disabled={!value}>
            <X aria-hidden="true" /> Clear All
          </Button>
        </div>
      </div>
    </div>
  );
}
