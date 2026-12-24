export const ROWS = 8;
export const SEATS = 16;
export const MAX_SEATS = 6;

export type Zone = 'parter' | 'lower' | 'upper';

export interface Seat {
  id: string;
  sector: string;
  row: number;
  number: number;
  x: number;
  y: number;
  free: boolean;
}

export interface Sector {
  id: string;
  zone: Zone;
  path: string;
  labelAt: [number, number];
  box: [number, number, number, number];
  place: (row: number, seat: number) => [number, number];
}

const prices: Record<Zone, { GBP: number; EUR: number }> = {
  parter: { GBP: 12000, EUR: 13500 },
  lower: { GBP: 8500, EUR: 9500 },
  upper: { GBP: 5500, EUR: 6500 },
};

export function priceOf(zone: Zone, currency: 'GBP' | 'EUR') {
  return prices[zone][currency];
}

/** Stage at the top; the bowl opens towards it. */
export const CENTER: [number, number] = [500, 200];
const rad = (deg: number) => (deg * Math.PI) / 180;
const polar = (r: number, deg: number): [number, number] =>
  [CENTER[0] + r * Math.cos(rad(deg)), CENTER[1] + r * Math.sin(rad(deg))];

function arcSector(id: string, zone: Zone, inner: number, outer: number, from: number, to: number): Sector {
  const [a, b] = [polar(inner, from), polar(outer, from)];
  const [c, d] = [polar(outer, to), polar(inner, to)];
  const path = `M${a} L${b} A${outer} ${outer} 0 0 0 ${c} L${d} A${inner} ${inner} 0 0 1 ${a}Z`;
  const pts = [a, b, c, d, polar(outer, (from + to) / 2), polar(inner, (from + to) / 2)];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const step = (outer - inner) / ROWS;
  return {
    id, zone, path,
    labelAt: polar((inner + outer) / 2, (from + to) / 2),
    box: [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)],
    // Row 1 is nearest the field; seats run left to right for a viewer facing the stage.
    place: (row, seat) => polar(inner + step * (row - .5), from - (from - to) * (seat - .5) / SEATS),
  };
}

function floorSector(id: string, x: number, y: number, w: number, h: number): Sector {
  return {
    id, zone: 'parter',
    path: `M${x} ${y}h${w}v${h}h${-w}Z`,
    labelAt: [x + w / 2, y + h / 2],
    box: [x, y, w, h],
    place: (row, seat) => [x + w * (seat - .5) / SEATS, y + h * (row - .5) / ROWS],
  };
}

const span = 50, gap = 2, start = 190;
const arcs = (prefix: number, zone: Zone, inner: number, outer: number) =>
  [0, 1, 2, 3].map(i => arcSector(`${prefix + i + 1}`, zone, inner, outer, start - i * span - gap / 2, start - (i + 1) * span + gap / 2));

export const SECTORS: Sector[] = [
  floorSector('P1', 236, 112, 238, 104),
  floorSector('P2', 236, 226, 238, 104),
  floorSector('P3', 526, 112, 238, 104),
  floorSector('P4', 526, 226, 238, 104),
  ...arcs(100, 'lower', 315, 395),
  ...arcs(200, 'upper', 412, 492),
];

export const FREE_PER_SECTOR: Record<string, number> = { london: 72, paris: 4, berlin: 0, vienna: 51, barcelona: 30 };

function random(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Stable layout: free seats come in groups of 2–4 spread over different rows. */
export function freeSeats(concert: string, sector: string): Set<string> {
  const target = FREE_PER_SECTOR[concert] ?? 0;
  const free = new Set<string>();
  if (concert === 'london' && sector === '101') ['101-3-7', '101-3-8'].forEach(s => free.add(s));
  const next = random(`${concert}/${sector}`);
  let lastRow = 0;
  for (let guard = 0; free.size < target && guard < 5000; guard++) {
    const left = target - free.size;
    let size = Math.min(left, 2 + Math.floor(next() * 3));
    if (left - size === 1) size = size < 4 ? size + 1 : size - 1;
    let row = 1 + Math.floor(next() * ROWS);
    if (row === lastRow && guard < 4000) continue;
    const first = 1 + Math.floor(next() * (SEATS - size + 1));
    const ids = Array.from({ length: size }, (_, i) => `${sector}-${row}-${first + i}`);
    // Keep a taken seat on both sides so groups do not merge into longer runs.
    const edges = [`${sector}-${row}-${first - 1}`, `${sector}-${row}-${first + size}`];
    if (ids.some(id => free.has(id)) || (guard < 4000 && edges.some(id => free.has(id)))) continue;
    ids.forEach(id => free.add(id));
    lastRow = row;
  }
  return free;
}

export function seatsOf(concert: string, sector: Sector): Seat[] {
  const free = freeSeats(concert, sector.id);
  const seats: Seat[] = [];
  for (let row = 1; row <= ROWS; row++) {
    for (let number = 1; number <= SEATS; number++) {
      const id = `${sector.id}-${row}-${number}`;
      const [x, y] = sector.place(row, number);
      seats.push({ id, sector: sector.id, row, number, x, y, free: free.has(id) });
    }
  }
  return seats;
}

export function parseSeat(id: string) {
  const [sector, row, number] = id.split('-');
  return { sector, row: +row, number: +number, zone: SECTORS.find(s => s.id === sector)!.zone };
}
