import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { concertDetails, concerts, icsFile } from './concerts';
import { Booking } from './booking';
import { freeSeats, SECTORS } from './venue';

beforeAll(() => {
  globalThis.IntersectionObserver ??= class {
    observe() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
  HTMLMediaElement.prototype.play = () => Promise.resolve();
  HTMLMediaElement.prototype.pause = () => undefined;
  HTMLMediaElement.prototype.load = () => undefined;
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  globalThis.matchMedia ??= (() => ({ matches: true })) as unknown as typeof matchMedia;
});

async function render(locale: 'ru' | 'en') {
  await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] }).compileComponents();
  const fixture = TestBed.createComponent(App);
  fixture.componentRef.setInput('locale', locale);
  await fixture.whenStable();
  return fixture;
}

describe('App', () => {
  it('labels the tour as fictional in Russian', async () => {
    const el = (await render('ru')).nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('QUEEN');
    expect(el.textContent).toContain('Вымышленный тур · Билеты не продаются');
  });

  it('switches copy to English', async () => {
    const el = (await render('en')).nativeElement as HTMLElement;
    expect(el.textContent).toContain('Fictional tour · No tickets for sale');
    expect(el.textContent).toContain('Lights down. Tonight the whole stadium sings.');
  });

  it('offers seats for open dates and none for sold-out Berlin', async () => {
    const el = (await render('ru')).nativeElement as HTMLElement;
    const rows = el.querySelectorAll('#dates li.reveal');
    expect(rows.length).toBe(5);
    expect(el.querySelectorAll('.seats').length).toBe(4);
    expect(el.querySelector('[data-concert="berlin"]')).toBeNull();
    expect(rows[2].textContent).toContain('Мест нет');
  });

  it('filters with the custom city picker by keyboard', async () => {
    const fixture = await render('en');
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('.trigger')!.click();
    await fixture.whenStable();
    const list = el.querySelector<HTMLElement>('[role=listbox]')!;
    for (const key of ['ArrowDown', 'ArrowDown', 'Enter']) {
      list.dispatchEvent(new KeyboardEvent('keydown', { key }));
    }
    await fixture.whenStable();
    expect(el.querySelectorAll('#dates li.reveal').length).toBe(1);
    expect(el.querySelector('#dates li.reveal h3')?.textContent).toContain('Paris');
  });
});

describe('concert data', () => {
  it('derives prices and scarcity from availability', () => {
    const [london, paris, berlin] = concerts.map(show => concertDetails(show, 'en'));
    expect(london.price).toBe('£55');
    expect(paris.limited).toBe(true);
    expect(berlin.price).toBeNull();
  });
});

describe('seat layout', () => {
  it('matches the planned free seats per section and stays stable', () => {
    const expected = { london: 72, paris: 4, berlin: 0, vienna: 51, barcelona: 30 };
    for (const [city, free] of Object.entries(expected)) {
      for (const sector of SECTORS) expect(freeSeats(city, sector.id).size).toBe(free);
    }
    expect(freeSeats('london', '101')).toEqual(freeSeats('london', '101'));
    expect(freeSeats('london', '101').has('101-3-7')).toBe(true);
    expect(freeSeats('london', '101').has('101-3-8')).toBe(true);
  });
});

describe('Booking', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.inject(Booking).finish();
  });

  it('prices London lower-tier seats and recalculates on removal', () => {
    const booking = TestBed.inject(Booking);
    booking.start('london', () => true);
    booking.toggle('101-3-7');
    booking.toggle('101-3-8');
    expect(booking.total()).toBe(17000);
    booking.toggle('101-3-7');
    expect(booking.total()).toBe(8500);
  });

  it('caps the cart at six seats', () => {
    const booking = TestBed.inject(Booking);
    booking.start('london', () => true);
    for (let seat = 1; seat <= 7; seat++) booking.toggle(`P1-1-${seat}`);
    expect(booking.selected().length).toBe(6);
    expect(booking.limitHit()).toBe(true);
  });

  it('asks before dropping a cart for another concert', () => {
    const booking = TestBed.inject(Booking);
    booking.start('london', () => true);
    booking.toggle('101-3-7');
    expect(booking.start('paris', () => false)).toBe(false);
    expect(booking.concertId()).toBe('london');
    expect(booking.start('paris', () => true)).toBe(true);
    expect(booking.selected()).toEqual([]);
  });

  it('confirms only a non-empty order and clears it afterwards', () => {
    const booking = TestBed.inject(Booking);
    booking.start('vienna', () => true);
    booking.confirm();
    expect(booking.step()).toBe('seats');
    booking.toggle('P1-1-1');
    booking.confirm();
    expect(booking.step()).toBe('done');
    booking.finish();
    expect(booking.selected()).toEqual([]);
    expect(booking.open()).toBe(false);
  });

  it('keeps a held cart in localStorage until the hold ends', () => {
    const booking = TestBed.inject(Booking);
    booking.start('london', () => true);
    booking.toggle('101-3-7');
    expect(JSON.parse(localStorage.getItem('queen-cart')!).selected).toEqual(['101-3-7']);
    expect(booking.remaining()).toBeGreaterThan(9 * 60_000);
    booking.finish();
    expect(localStorage.getItem('queen-cart')).toBeNull();
  });
});

describe('calendar', () => {
  it('writes the London show in UTC from its local start', () => {
    const ics = icsFile(concerts[0], 'London', ['Section 101']);
    expect(ics).toContain('DTSTART:20270612T190000Z');
    expect(ics).toContain('LOCATION:Crown Field\\, London');
  });
});
