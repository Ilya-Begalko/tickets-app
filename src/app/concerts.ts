import { Locale } from './copy';

export const concerts = [
  {
    id: 'london', city: { ru: 'Лондон', en: 'London' }, country: 'GB',
    date: '2027-06-12', time: '20:00', venue: 'Crown Field', freePerSection: 72,
  },
  {
    id: 'paris', city: { ru: 'Париж', en: 'Paris' }, country: 'FR',
    date: '2027-06-19', time: '20:30', venue: 'Stade Lumière Noire', freePerSection: 4,
  },
  {
    id: 'berlin', city: { ru: 'Берлин', en: 'Berlin' }, country: 'DE',
    date: '2027-06-26', time: '20:00', venue: 'Sternbogen Stadion', freePerSection: 0,
  },
  {
    id: 'vienna', city: { ru: 'Вена', en: 'Vienna' }, country: 'AT',
    date: '2027-07-03', time: '19:30', venue: 'Samtkrone Arena', freePerSection: 51,
  },
  {
    id: 'barcelona', city: { ru: 'Барселона', en: 'Barcelona' }, country: 'ES',
    date: '2027-07-10', time: '21:00', venue: 'Estadi Quatre Raigs', freePerSection: 30,
  },
].sort((a, b) => a.date.localeCompare(b.date));

/** Summer UTC offsets of the venues: the schedule lists local wall time. */
const OFFSET: Record<string, string> = { GB: '+01:00', FR: '+02:00', DE: '+02:00', AT: '+02:00', ES: '+02:00' };

export function startsAt(show: typeof concerts[number]) {
  return Date.parse(`${show.date}T${show.time}:00${OFFSET[show.country]}`);
}

/** Two-hour event in iCalendar format for a demo ticket. */
export function icsFile(show: typeof concerts[number], city: string, seats: string[]) {
  const stamp = (t: number) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const start = startsAt(show);
  const esc = (s: string) => s.replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Queen The Last Spotlight demo//EN', 'BEGIN:VEVENT',
    `UID:${show.id}-${start}@queen-demo`, `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(start + 2 * 3600_000)}`,
    `SUMMARY:${esc(`Queen — The Last Spotlight · ${city}`)}`,
    `LOCATION:${esc(`${show.venue}, ${city}`)}`,
    `DESCRIPTION:${esc(`DEMO — not valid for entry\n${seats.join('\n')}`)}`,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

export function concertDetails(show: typeof concerts[number], language: Locale) {
  const locale = language === 'ru' ? 'ru-RU' : 'en-GB';
  // The schedule specifies local wall time; never shift the date to the viewer's zone.
  const date = new Date(`${show.date}T${show.time}`);
  const parts = new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'long', year: 'numeric' })
    .formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  const currency = show.country === 'GB' ? 'GBP' : 'EUR';
  const seatsPerSection = 8 * 16;
  // All twelve sections have equal availability, including the cheapest upper tier.
  const minimum = currency === 'GBP' ? 5500 : 6500;
  const price = show.freePerSection ? new Intl.NumberFormat(locale, {
    style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0,
  }).format(minimum / 100) : null;
  return {
    ...show, day: part('day'), month: part('month'), year: part('year'), price,
    limited: show.freePerSection > 0 && show.freePerSection <= seatsPerSection * .1,
  };
}
