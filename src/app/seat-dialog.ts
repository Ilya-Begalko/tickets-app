import { Component, computed, DOCUMENT, effect, ElementRef, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Booking } from './booking';
import { clock } from './booking';
import { concertDetails, icsFile } from './concerts';
import { copy, Locale } from './copy';
import { Icon } from './icon';
import { freeSeats, MAX_SEATS, priceOf, ROWS, SEATS, Seat, Sector, SECTORS, seatsOf } from './venue';

type Box = [number, number, number, number];
const WHOLE: Box = [0, 20, 1000, 690];

@Component({
  selector: 'app-seat-dialog',
  imports: [Icon, RouterLink],
  templateUrl: './seat-dialog.html',
  styleUrl: './seat-dialog.scss',
})
export class SeatDialog {
  private readonly document = inject(DOCUMENT);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly svg = viewChild<ElementRef<SVGSVGElement>>('map');
  protected readonly booking = inject(Booking);
  readonly locale = input.required<Locale>();
  readonly closed = output<void>();

  protected readonly text = computed(() => copy[this.locale()]);
  protected readonly sectors = SECTORS;
  protected readonly stage = { x: 380, y: 34, w: 240, h: 54 };
  protected readonly view = signal<Box>(WHOLE);
  protected readonly mode = signal<'map' | 'list'>('map');
  protected readonly sheet = signal(false);
  protected readonly hint = signal('');
  protected readonly cursor = signal<string | null>(null);

  protected readonly details = computed(() => {
    const concert = this.booking.concert();
    return concert ? concertDetails(concert, this.locale()) : null;
  });
  protected readonly viewBox = computed(() => this.view().map(n => n.toFixed(1)).join(' '));
  protected readonly scale = computed(() => WHOLE[2] / this.view()[2]);
  protected readonly availability = computed(() => {
    const id = this.booking.concertId() ?? '';
    return new Map(SECTORS.map(s => [s.id, freeSeats(id, s.id)]));
  });
  protected readonly openSector = computed(() => SECTORS.find(s => s.id === this.booking.sector()) ?? null);
  protected readonly seats = computed(() => {
    const sector = this.openSector();
    return sector ? seatsOf(this.booking.concertId()!, sector) : [];
  });
  protected readonly selectedSet = computed(() => new Set(this.booking.selected()));
  constructor() {
    effect(() => {
      const open = this.booking.open();
      const dialog = this.dialog().nativeElement;
      this.document.documentElement.classList.toggle('locked', open);
      if (open && !dialog.open) {
        dialog.showModal();
        untracked(() => this.fit(this.openSector()?.box ?? WHOLE, false));
      } else if (!open && dialog.open) {
        dialog.close();
      }
    });
  }

  protected money(minor: number) {
    return new Intl.NumberFormat(this.locale() === 'ru' ? 'ru-RU' : 'en-GB', {
      style: 'currency', currency: this.booking.currency(), currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0,
    }).format(minor / 100);
  }

  protected count(n: number) {
    const [one, few, many] = this.text().plural;
    if (this.locale() === 'en') return `${n} ${n === 1 ? one : few}`;
    const mod10 = n % 10, mod100 = n % 100;
    const word = mod10 === 1 && mod100 !== 11 ? one : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? few : many;
    return `${n} ${word}`;
  }

  protected sectorPrice(sector: Sector) {
    return this.money(priceOf(sector.zone, this.booking.currency()));
  }

  protected sectorLabel(sector: Sector) {
    const free = this.availability().get(sector.id)!.size;
    const t = this.text();
    return `${t.sector} ${sector.id}, ${t.zones[sector.zone]}, ${free ? `${free} ${t.free}, ${this.sectorPrice(sector)}` : t.soldOut}`;
  }

  protected seatLabel(seat: Seat) {
    const t = this.text();
    const zone = SECTORS.find(s => s.id === seat.sector)!.zone;
    const state = this.selectedSet().has(seat.id) ? t.selectedSeat : seat.free ? t.free : t.taken;
    return `${t.sector} ${seat.sector}, ${t.row} ${seat.row}, ${t.seat} ${seat.number}, ${this.money(priceOf(zone, this.booking.currency()))}, ${state}`;
  }

  protected openSectorById(sector: Sector) {
    this.booking.sector.set(sector.id);
    this.fit(sector.box);
    this.cursor.set(this.seats().find(s => s.free)?.id ?? this.seats()[0].id);
  }

  protected toggleSeat(seat: Seat) {
    this.cursor.set(seat.id);
    if (!seat.free) return;
    this.booking.toggle(seat.id);
    this.hint.set(this.seatLabel(seat));
  }

  protected seatKey(event: KeyboardEvent, seat: Seat) {
    const moves: Record<string, [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.toggleSeat(seat);
      return;
    }
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    const row = Math.min(ROWS, Math.max(1, seat.row + move[0]));
    const number = Math.min(SEATS, Math.max(1, seat.number + move[1]));
    const id = `${seat.sector}-${row}-${number}`;
    this.cursor.set(id);
    this.hint.set(this.seatLabel(this.seats().find(s => s.id === id)!));
    requestAnimationFrame(() => this.dialog().nativeElement.querySelector<SVGElement>(`[data-seat="${id}"]`)?.focus());
  }

  protected zoom(factor: number, at?: [number, number]) {
    const [x, y, w, h] = this.view();
    const nw = Math.min(WHOLE[2] * 1.2, Math.max(this.minWidth(), w / factor));
    const nh = nw * h / w;
    const [cx, cy] = at ?? [x + w / 2, y + h / 2];
    this.animate([cx - (cx - x) * nw / w, cy - (cy - y) * nh / h, nw, nh]);
  }

  protected whole() {
    this.booking.sector.set(null);
    this.fit(WHOLE);
  }

  /** Closest zoom: a parter section with margins; phones may go closer to keep 44px targets. */
  private minWidth() {
    const width = this.svg()?.nativeElement.getBoundingClientRect().width || 1000;
    return Math.min(340, width * 14 / 44);
  }

  protected fit(box: Box, animated = true) {
    let target: Box = box;
    const rect = this.svg()?.nativeElement.getBoundingClientRect();
    if (box !== WHOLE && rect?.width) {
      const aspect = rect.width / rect.height;
      const pad = 1.3;
      // Phones open a sector at readable seat size (about half of it on screen) and rely on pan/pinch.
      const w = rect.width < 700
        ? Math.max(this.minWidth(), box[2] * .62)
        : Math.max(box[2] * pad, box[3] * pad * aspect, Math.min(340, rect.width * 14 / 44));
      const h = w / aspect;
      target = [box[0] + box[2] / 2 - w / 2, box[1] + box[3] / 2 - h / 2, w, h];
    }
    if (animated) this.animate(target);
    else this.view.set(target);
  }

  private animate(target: Box) {
    const from = this.view();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const began = performance.now();
    const tick = (now: number) => {
      const t = reduce ? 1 : Math.min(1, (now - began) / 520);
      const ease = 1 - Math.pow(1 - t, 3);
      this.view.set(from.map((v, i) => v + (target[i] - v) * ease) as Box);
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  private drag: { id: number; x: number; y: number; box: Box; moved: boolean } | null = null;
  private readonly pointers = new Map<number, [number, number]>();
  private pinch: { dist: number; mid: [number, number]; box: Box } | null = null;

  private pinchState() {
    const [a, b] = [...this.pointers.values()];
    return { dist: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as [number, number] };
  }

  protected pointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    this.pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (this.pointers.size === 2) {
      this.pinch = { ...this.pinchState(), box: this.view() };
      if (this.drag) this.drag.moved = true;
      for (const id of this.pointers.keys()) this.svg()?.nativeElement.setPointerCapture(id);
      return;
    }
    this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, box: this.view(), moved: false };
  }

  protected pointerMove(event: PointerEvent) {
    const svg = this.svg()?.nativeElement;
    if (this.pointers.has(event.pointerId)) this.pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (this.pinch && this.pointers.size === 2 && svg) {
      const { dist, mid } = this.pinchState();
      const start = this.pinch.box, rect = svg.getBoundingClientRect();
      const k = Math.max(start[2] / rect.width, start[3] / rect.height);
      const nw = Math.min(WHOLE[2] * 1.2, Math.max(this.minWidth(), start[2] * this.pinch.dist / Math.max(dist, 1)));
      const nh = nw * start[3] / start[2], nk = k * nw / start[2];
      // Keep the map point under the starting midpoint glued to the fingers' current midpoint.
      const px = start[0] + (this.pinch.mid[0] - rect.left) * k + (start[2] - rect.width * k) / 2;
      const py = start[1] + (this.pinch.mid[1] - rect.top) * k + (start[3] - rect.height * k) / 2;
      this.view.set([px - (mid[0] - rect.left) * nk - (nw - rect.width * nk) / 2, py - (mid[1] - rect.top) * nk - (nh - rect.height * nk) / 2, nw, nh]);
      return;
    }
    const drag = this.drag;
    if (!drag || drag.id !== event.pointerId || !svg) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    if (!drag.moved) svg.setPointerCapture(event.pointerId);
    drag.moved = true;
    const rect = svg.getBoundingClientRect();
    const k = Math.max(drag.box[2] / rect.width, drag.box[3] / rect.height);
    this.view.set([drag.box[0] - dx * k, drag.box[1] - dy * k, drag.box[2], drag.box[3]]);
  }

  protected pointerUp(event: PointerEvent) {
    // A pan gesture must not also count as a click on the sector or seat under the pointer.
    if (this.drag?.moved || this.pinch) {
      // Touch pans often end without a click, so the guard must not outlive this gesture.
      const svg = this.svg()?.nativeElement;
      const stop = (e: Event) => e.stopPropagation();
      svg?.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => svg?.removeEventListener('click', stop, { capture: true }));
    }
    this.pointers.delete(event.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    this.drag = null;
  }

  protected wheel(event: WheelEvent) {
    event.preventDefault();
    const svg = this.svg()!.nativeElement;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    this.zoom(event.deltaY < 0 ? 1.25 : .8, [point.x, point.y]);
  }

  protected listSeats(sector: Sector) {
    const free = [...this.availability().get(sector.id)!];
    const rows = new Map<number, number[]>();
    for (const id of free) {
      const [, row, seat] = id.split('-').map(Number);
      rows.set(row, [...(rows.get(row) ?? []), seat].sort((a, b) => a - b));
    }
    return [...rows.entries()].sort((a, b) => a[0] - b[0]);
  }

  protected listToggle(sector: Sector, row: number, number: number) {
    const id = `${sector.id}-${row}-${number}`;
    this.booking.toggle(id);
    this.hint.set(this.seatLabel({ id, sector: sector.id, row, number, x: 0, y: 0, free: true }));
  }

  protected cancel(event: Event) {
    event.preventDefault();
    if (this.sheet()) this.sheet.set(false);
    else this.close();
  }

  protected close() {
    if (this.booking.step() === 'done') this.booking.finish();
    else this.booking.open.set(false);
    this.sheet.set(false);
    this.closed.emit();
  }

  protected readonly clock = computed(() => clock(this.booking.remaining()));
  protected readonly routeUrl = computed(() => {
    const show = this.details();
    return show ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${show.venue}, ${show.city[this.locale()]}`)}` : '';
  });

  protected downloadIcs() {
    const show = this.details()!;
    const t = this.text();
    const seats = this.booking.lines().map(l => `${t.sector} ${l.sector} · ${t.row} ${l.row} · ${t.seat} ${l.number}`);
    const url = URL.createObjectURL(new Blob([icsFile(show, show.city[this.locale()], seats)], { type: 'text/calendar' }));
    const a = Object.assign(this.document.createElement('a'), { href: url, download: `queen-${show.id}.ics` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  protected readonly max = MAX_SEATS;
}
