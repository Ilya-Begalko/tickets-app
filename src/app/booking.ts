import { computed, Injectable, signal } from '@angular/core';
import { concerts } from './concerts';
import { MAX_SEATS, parseSeat, priceOf } from './venue';

export type Step = 'seats' | 'review' | 'done';

const KEY = 'queen-cart';
export const HOLD_MS = 10 * 60_000;

export function clock(ms: number) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Demo cart kept in localStorage for a 10-minute hold; nothing is reserved on a server. */
@Injectable({ providedIn: 'root' })
export class Booking {
  readonly concertId = signal<string | null>(null);
  readonly open = signal(false);
  readonly step = signal<Step>('seats');
  readonly sector = signal<string | null>(null);
  readonly selected = signal<string[]>([]);
  readonly limitHit = signal(false);
  readonly heldUntil = signal<number | null>(null);
  readonly now = signal(Date.now());
  readonly expired = signal(false);
  private timer: ReturnType<typeof setInterval> | null = null;

  readonly concert = computed(() => concerts.find(c => c.id === this.concertId()) ?? null);
  readonly currency = computed(() => (this.concert()?.country === 'GB' ? 'GBP' : 'EUR') as 'GBP' | 'EUR');
  readonly lines = computed(() => this.selected().map(id => {
    const seat = parseSeat(id);
    return { id, ...seat, price: priceOf(seat.zone, this.currency()) };
  }));
  readonly total = computed(() => this.lines().reduce((sum, line) => sum + line.price, 0));
  readonly remaining = computed(() => {
    const until = this.heldUntil();
    return until ? Math.max(0, until - this.now()) : 0;
  });

  constructor() {
    this.restore();
  }

  private save() {
    const held = this.heldUntil(), selected = this.selected();
    try {
      if (held && selected.length && this.step() !== 'done') {
        localStorage.setItem(KEY, JSON.stringify({ concertId: this.concertId(), selected, heldUntil: held }));
      } else {
        localStorage.removeItem(KEY);
      }
    } catch { /* storage may be unavailable (private mode) */ }
  }

  private restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      if (!saved || saved.heldUntil <= Date.now() || !concerts.some(c => c.id === saved.concertId)) return;
      const ids = (saved.selected as unknown[]).filter((s): s is string => typeof s === 'string').slice(0, MAX_SEATS);
      if (!ids.length) return;
      this.concertId.set(saved.concertId);
      this.selected.set(ids);
      this.hold(saved.heldUntil);
    } catch { /* ignore a corrupt or inaccessible cart */ }
  }

  private hold(until: number | null) {
    this.heldUntil.set(until);
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (!until) return;
    this.now.set(Date.now());
    this.timer = setInterval(() => {
      this.now.set(Date.now());
      if (this.remaining() === 0 && this.step() !== 'done') {
        this.reset();
        this.expired.set(true);
      }
    }, 1000);
  }

  /** Returns false when the visitor declined to drop a cart from another concert. */
  start(id: string, confirmSwitch: () => boolean) {
    if (this.concertId() !== id && this.selected().length) {
      if (!confirmSwitch()) return false;
      this.reset();
    }
    if (this.concertId() !== id) this.sector.set(null);
    this.concertId.set(id);
    if (this.step() === 'done') this.reset();
    this.expired.set(false);
    this.open.set(true);
    return true;
  }

  toggle(id: string) {
    this.limitHit.set(false);
    this.expired.set(false);
    if (this.selected().includes(id)) {
      this.selected.update(list => list.filter(s => s !== id));
      if (!this.selected().length) this.hold(null);
    } else if (this.selected().length >= MAX_SEATS) {
      this.limitHit.set(true);
    } else {
      if (!this.selected().length) this.hold(Date.now() + HOLD_MS);
      this.selected.update(list => [...list, id]);
    }
    this.save();
  }

  confirm() {
    if (this.selected().length) {
      this.step.set('done');
      this.hold(null);
    }
    this.save();
  }

  reset() {
    this.selected.set([]);
    this.step.set('seats');
    this.sector.set(null);
    this.limitHit.set(false);
    this.hold(null);
    this.save();
  }

  finish() {
    this.reset();
    this.open.set(false);
  }
}
