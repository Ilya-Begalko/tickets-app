import { afterNextRender, Component, computed, DestroyRef, DOCUMENT, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { copy, Locale } from './copy';
import { Icon } from './icon';
import { Reveal } from './reveal';

const recordings = [
  {
    title: 'Radio Ga Ga',
    video: 'radio-ga-ga-1080p.mp4',
    image: 'trailer-duet.webp',
    alt: { ru: 'Фредди Меркьюри и Брайан Мэй на сцене', en: 'Freddie Mercury and Brian May on stage' },
  },
  {
    title: 'Bohemian Rhapsody',
    video: 'Queen - Bohemian Rhapsody (Live Aid 1985).mp4',
    image: 'archive-band.jpg',
    alt: { ru: 'Чёрно-белый портрет группы Queen', en: 'Black-and-white portrait of Queen' },
  },
  {
    title: 'We Will Rock You',
    video: 'Queen - We Will Rock You •  Live in Montreal 1981 Excellent  (1).mp4',
    image: 'archive-stage.jpg',
    alt: { ru: 'Сцена в золотом свете прожекторов', en: 'The stage under golden spotlights' },
  },
];

@Component({
  selector: 'app-recordings',
  imports: [Icon, Reveal],
  templateUrl: './recordings.html',
  styleUrl: './recordings.scss',
})
export class Recordings {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly player = viewChild.required<ElementRef<HTMLVideoElement>>('player');
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly document = inject(DOCUMENT);
  private trigger?: HTMLButtonElement;
  readonly locale = input.required<Locale>();
  protected readonly text = computed(() => copy[this.locale()]);
  protected readonly songs = recordings;
  protected readonly active = signal<number | null>(null);
  protected readonly failed = signal(false);
  protected readonly playing = signal(false);
  protected readonly idle = signal(false);
  private idleTimer?: ReturnType<typeof setTimeout>;

  /** Show the floating controls, then hide them again while the video keeps playing. */
  protected wake() {
    this.idle.set(false);
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => this.idle.set(true), 3000);
  }
  protected readonly current = computed(() => recordings[this.active() ?? 0]);
  protected readonly encode = encodeURIComponent;
  readonly started = output<void>();

  constructor() {
    const destroy = inject(DestroyRef);
    destroy.onDestroy(() => clearTimeout(this.idleTimer));
    afterNextRender(() => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const observer = new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
          const video = target as HTMLVideoElement;
          if (isIntersecting && this.active() === null) {
            video.src ||= video.dataset['src']!;
            video.play().catch(() => undefined);
          } else {
            video.pause();
          }
        }
      }, { threshold: .35 });
      this.previews().forEach(video => observer.observe(video));
      destroy.onDestroy(() => observer.disconnect());
    });
  }

  private previews() {
    return [...this.host.nativeElement.querySelectorAll<HTMLVideoElement>('video.preview')];
  }

  play(index: number, trigger?: HTMLButtonElement) {
    if (trigger) this.trigger = trigger;
    this.previews().forEach(video => video.pause());
    this.started.emit();
    this.active.set(index);
    this.failed.set(false);
    const player = this.player().nativeElement;
    player.src = `media/queen/${encodeURIComponent(this.current().video)}`;
    player.play().catch((error: DOMException) => {
      // Native controls remain usable if a browser disallows immediate playback.
      if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') this.failed.set(true);
    });
    const dialog = this.dialog().nativeElement;
    if (!dialog.open) {
      this.document.documentElement.classList.add('locked');
      dialog.showModal();
    }
    player.focus({ preventScroll: true });
  }

  protected cancel(event: Event) {
    event.preventDefault();
    this.close();
  }

  close() {
    if (this.active() === null) return;
    const player = this.player().nativeElement;
    player.pause();
    player.removeAttribute('src');
    player.load();
    this.active.set(null);
    this.playing.set(false);
    clearTimeout(this.idleTimer);
    this.dialog().nativeElement.close();
    this.document.documentElement.classList.remove('locked');
    requestAnimationFrame(() => {
      this.trigger?.focus({ preventScroll: true });
      this.previews().forEach(video => video.src && video.play().catch(() => undefined));
    });
  }
}
