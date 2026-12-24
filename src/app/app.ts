import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DOCUMENT, effect, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { copy, Locale } from './copy';
import { Hero } from './hero';
import { Icon } from './icon';
import { Schedule } from './schedule';
import { SeatDialog } from './seat-dialog';
import { Booking, clock } from './booking';
import { Recordings } from './recordings';
import { Gallery } from './gallery';

@Component({
  imports: [NgTemplateOutlet, RouterLink, Icon, Hero, Schedule, Recordings, Gallery, SeatDialog],
  selector: 'app-poster',
  styleUrl: './app.scss',
  templateUrl: './app.html',
  host: {
    '(window:scroll)': 'onScroll()',
    '(document:keydown.escape)': 'escape()',
  },
})
export class App {
  private readonly document = inject(DOCUMENT);
  protected readonly booking = inject(Booking);
  protected readonly clock = computed(() => clock(this.booking.remaining()));
  private seatTrigger?: HTMLButtonElement;
  private readonly menuButton = viewChild.required<ElementRef<HTMLButtonElement>>('menuButton');
  private readonly dates = viewChild.required(Schedule);
  private readonly recordings = viewChild.required(Recordings);
  private readonly gallery = viewChild.required(Gallery);
  readonly locale = input.required<Locale>();
  protected readonly sections = ['tour', 'dates', 'videos', 'gallery'] as const;
  protected readonly social = [
    { label: 'Telegram', href: 'https://t.me/ilbglk', icon: 'telegram', external: true },
    { label: 'GitHub', href: 'https://github.com/Ilya-Begalko', icon: 'github', external: true },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ilya-begalko/', icon: 'linkedin', external: true },
    { label: 'Email', href: 'mailto:ilya.begalko@gmail.com', icon: 'mail', external: false },
  ] as const;
  protected readonly text = computed(() => copy[this.locale()]);
  protected readonly menuOpen = signal(false);
  protected readonly scrolled = signal(false);
  protected readonly active = signal('tour');

  constructor() {
    effect(() => {
      this.document.documentElement.lang = this.locale();
    });
  }

  protected leaveHeader(header: HTMLElement, target: EventTarget | null) {
    if (target instanceof Node && !header.contains(target)) this.menuOpen.set(false);
  }

  protected onScroll() {
    this.scrolled.set(window.scrollY > 12);
    const marker = window.innerHeight * 0.35;
    const bottom = window.scrollY + window.innerHeight >= this.document.documentElement.scrollHeight - 2;
    const passed = this.sections.filter(id => this.document.getElementById(id)!.getBoundingClientRect().top < marker);
    this.active.set(bottom ? 'gallery' : passed.at(-1) ?? 'tour');
  }

  protected resumeCart() {
    this.seatTrigger = undefined;
    this.booking.start(this.booking.concertId()!, () => true);
  }

  protected jump(section: App['sections'][number], chooseCity = false) {
    this.menuOpen.set(false);
    const target = this.document.getElementById(section)!;
    target.scrollIntoView();
    if (chooseCity) {
      this.dates().focusFilter();
    } else {
      target.focus({ preventScroll: true });
    }
  }

  protected watch(trigger: HTMLButtonElement) {
    this.recordings().play(0, trigger);
  }

  protected openSeats({ id, trigger }: { id: string; trigger: HTMLButtonElement }) {
    this.seatTrigger = trigger;
    this.booking.start(id, () => confirm(this.text().switchCart));
  }

  protected seatsClosed() {
    const id = this.seatTrigger?.dataset['concert'];
    // The filter may have re-rendered the row, so find the button again by concert.
    requestAnimationFrame(() => this.document.querySelector<HTMLButtonElement>(`[data-concert="${id}"]`)?.focus());
  }

  protected escape() {
    if (this.booking.open()) return;
    if (this.menuOpen()) {
      this.menuOpen.set(false);
      this.menuButton().nativeElement.focus();
    } else {
      this.recordings().close();
      this.gallery().close();
    }
  }
}
