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
  /** Phone held sideways while the page stayed portrait (rotation lock): the player turns to match the viewer. */
  protected readonly turned = signal(false);
  protected readonly turnAngle = signal('90deg');
  private tilt = 0;
  private listening = false;
  private tilting = false;
  private readonly onTilt = (event: DeviceOrientationEvent) => this.readTilt(event);
  private readonly onResize = () => this.syncTurn();
  protected readonly current = computed(() => recordings[this.active() ?? 0]);
  protected readonly encode = encodeURIComponent;
  readonly started = output<void>();

  constructor() {
    const destroy = inject(DestroyRef);
    destroy.onDestroy(() => this.unlisten());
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
      this.listen();
    }
    player.focus({ preventScroll: true });
  }

  private listen() {
    if (this.listening) return;
    this.listening = true;
    const view = this.document.defaultView!;
    view.addEventListener('resize', this.onResize);
    view.screen.orientation?.addEventListener('change', this.onResize);
    this.watchTilt(view);
  }

  /**
   * Tilt is optional. It needs a secure context, and iOS asks for motion access from the tap that opened the player.
   * Without HTTPS, without the event, or after a refusal, the player simply follows the page.
   */
  private watchTilt(view: Window) {
    if (!view.isSecureContext || !('DeviceOrientationEvent' in view)) return;
    const orientation = view.DeviceOrientationEvent as typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };
    if (typeof orientation.requestPermission !== 'function') {
      this.startTilt(view);
      return;
    }
    orientation.requestPermission().then(answer => {
      if (answer === 'granted') this.startTilt(view);
    }).catch(() => undefined);
  }

  private startTilt(view: Window) {
    if (!this.listening || this.tilting) return;
    this.tilting = true;
    view.addEventListener('deviceorientation', this.onTilt);
  }

  private unlisten() {
    if (!this.listening) return;
    this.listening = false;
    const view = this.document.defaultView!;
    if (this.tilting) {
      this.tilting = false;
      view.removeEventListener('deviceorientation', this.onTilt);
    }
    view.removeEventListener('resize', this.onResize);
    view.screen.orientation?.removeEventListener('change', this.onResize);
  }

  /**
   * Screen angle follows the page: 90 or 270 means the browser already turned the layout, so no CSS turn is needed.
   * Angle 0 with the phone held sideways means rotation is locked and the player must turn itself.
   */
  private readTilt({ beta, gamma }: DeviceOrientationEvent) {
    if (beta === null || gamma === null) return;
    const side = Math.abs(gamma) > 45 && Math.abs(gamma) > Math.abs(beta);
    // Hysteresis keeps the picture from flickering when the phone is held near the threshold.
    if (!side && Math.abs(gamma) < 30) this.tilt = 0;
    else if (side) this.tilt = gamma > 0 ? 90 : -90;
    this.syncTurn();
  }

  private syncTurn() {
    const view = this.document.defaultView!;
    const angle = view.screen.orientation?.angle ?? (view as Window & { orientation?: number }).orientation ?? 0;
    const sideways = this.active() !== null && angle === 0 && view.innerHeight > view.innerWidth && this.tilt !== 0;
    // Turning the player clockwise suits a phone rotated anticlockwise, and the other way round.
    if (sideways) this.turnAngle.set(this.tilt > 0 ? '-90deg' : '90deg');
    this.turned.set(sideways);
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
    this.tilt = 0;
    this.turned.set(false);
    this.unlisten();
    this.dialog().nativeElement.close();
    this.document.documentElement.classList.remove('locked');
    requestAnimationFrame(() => {
      this.trigger?.focus({ preventScroll: true });
      this.previews().forEach(video => video.src && video.play().catch(() => undefined));
    });
  }
}
