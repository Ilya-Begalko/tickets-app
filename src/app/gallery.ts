import { Component, computed, DOCUMENT, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { copy, Locale } from './copy';
import { Icon } from './icon';
import { Reveal } from './reveal';

const photos = ['hero-stadium.webp', 'hero-mobile.jpg', 'archive-band.jpg', 'archive-stage.jpg', 'trailer-duet.webp'];

@Component({
  selector: 'app-gallery',
  imports: [Icon, Reveal],
  template: `
    <section class="wrap" aria-labelledby="gallery-title">
      <div reveal>
        <p class="eyebrow">{{ text().gallery }}</p>
        <h2 id="gallery-title">{{ text().galleryTitle }}</h2>
      </div>
      <ul class="grid">
        @for (photo of photos; track photo; let i = $index) {
          <li reveal [style.--d]="i * 80 + 'ms'">
            <button (click)="open(i, $event.currentTarget)" [attr.aria-label]="text().photo + ' ' + (i + 1)">
              <img [src]="'media/queen/' + photo" alt="" loading="lazy" />
            </button>
          </li>
        }
      </ul>
    </section>
    <dialog #dialog class="box" [attr.aria-label]="text().gallery" (cancel)="$event.preventDefault(); close()"
      (click)="$event.target === dialog && close()" (keydown.arrowleft)="step(-1)" (keydown.arrowright)="step(1)"
      (pointerdown)="swipeX = $event.clientX" (pointerup)="swipe($event.clientX)">
      @if (index() !== null) {
        <figure>
          <img [src]="'media/queen/' + photos[index()!]" [alt]="text().photo + ' ' + (index()! + 1)" />
        </figure>
        <button class="nav prev" (click)="step(-1)" [attr.aria-label]="text().prev"><app-icon name="chevron" /></button>
        <button class="nav next" (click)="step(1)" [attr.aria-label]="text().nextPhoto"><app-icon name="chevron" /></button>
        <button class="shut" (click)="close()" [attr.aria-label]="text().closePhoto"><app-icon name="close" /></button>
      }
    </dialog>
  `,
  styleUrl: './gallery.scss',
})
export class Gallery {
  private readonly document = inject(DOCUMENT);
  protected readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  readonly locale = input.required<Locale>();
  protected readonly text = computed(() => copy[this.locale()]);
  protected readonly photos = photos;
  protected readonly index = signal<number | null>(null);
  protected swipeX = 0;
  private trigger: HTMLElement | null = null;

  protected open(i: number, trigger: EventTarget | null) {
    this.trigger = trigger as HTMLElement;
    this.index.set(i);
    this.document.documentElement.classList.add('locked');
    this.dialog().nativeElement.showModal();
  }

  protected step(delta: number) {
    this.index.update(i => ((i ?? 0) + delta + photos.length) % photos.length);
  }

  protected swipe(x: number) {
    const dx = x - this.swipeX;
    if (Math.abs(dx) > 50) this.step(dx < 0 ? 1 : -1);
  }

  close() {
    if (this.index() === null) return;
    this.dialog().nativeElement.close();
    this.index.set(null);
    this.document.documentElement.classList.remove('locked');
    this.trigger?.focus({ preventScroll: true });
  }
}
