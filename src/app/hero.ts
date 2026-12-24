import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { concerts, startsAt } from './concerts';
import { copy, Locale } from './copy';
import { Icon } from './icon';

@Component({
  selector: 'app-hero',
  imports: [Icon],
  templateUrl: './hero.html',
  styleUrl: './hero.scss',
})
export class Hero {
  private readonly bg = viewChild.required<ElementRef<HTMLVideoElement>>('bg');
  readonly locale = input.required<Locale>();
  readonly dates = output<void>();
  readonly watch = output<HTMLButtonElement>();
  protected readonly text = computed(() => copy[this.locale()]);
  protected readonly letters = [...'QUEEN'];
  protected readonly playing = signal(false);
  protected readonly muted = signal(true);
  private readonly now = signal(Date.now());
  protected readonly countdown = computed(() => {
    const next = concerts.map(startsAt).find(t => t > this.now());
    if (!next) return null;
    const s = Math.floor((next - this.now()) / 1000);
    return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]
      .map((n, i) => ({ n: i ? String(n).padStart(2, '0') : String(n), unit: this.text().units[i] }));
  });

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    afterNextRender(() => {
      // Muted autoplay is allowed by browsers; motion-sensitive viewers start from the poster.
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.bg().nativeElement.play().catch(() => this.playing.set(false));
      }
    });
  }

  protected toggle(video: HTMLVideoElement) {
    if (video.paused) video.play().catch(() => undefined);
    else video.pause();
  }

  protected sound(video: HTMLVideoElement) {
    video.muted = !video.muted;
    this.muted.set(video.muted);
    if (!video.muted && video.paused) video.play().catch(() => undefined);
  }

  pauseBackground() {
    const video = this.bg().nativeElement;
    video.pause();
    video.muted = true;
    this.muted.set(true);
  }
}
