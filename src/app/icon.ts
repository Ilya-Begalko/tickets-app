import { Component, input } from '@angular/core';

const paths = {
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM8 3v4m8-4v4M3 10h18M7 14h1m3 0h1m3 0h1M7 17h1m3 0h1',
  play: 'M7 4.5 20 12 7 19.5Z',
  pause: 'M8 5v14M16 5v14',
  sound: 'M4 9h4l5-4v14l-5-4H4ZM17 9a4 4 0 0 1 0 6m2.5-8.5a7.5 7.5 0 0 1 0 11',
  muted: 'M4 9h4l5-4v14l-5-4H4Zm13 0 5 6m0-6-5 6',
  check: 'm5 12 5 5 9-10',
  telegram: 'M21.5 4 2.5 11.3l6 2.2M21.5 4l-3 16-7.6-5.6M21.5 4 8.5 13.5m0 0 1 5.5 1.4-4.6',
  github: 'M9 19c-4.5 1.4-4.5-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21',
  linkedin: 'M4 9h4v11H4zM6 3.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM11 9h4v1.6c.6-1 1.8-1.9 3.6-1.9 3 0 3.4 2.2 3.4 4.6V20h-4v-6c0-1.4-.4-2.3-1.7-2.3S15 12.6 15 14v6h-4z',
  mail: 'M3 5h18v14H3zm0 0 9 8 9-8',
  close: 'm5 5 14 14M19 5 5 19',
  menu: 'M2 6h20M2 12h20M2 18h20',
  chevron: 'm5 9 7 7 7-7',
  up: 'M12 21V3m-7 7 7-7 7 7',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
  lock: 'M6 10h12a2 2 0 0 1 2 2v8H4v-8a2 2 0 0 1 2-2ZM7 10V7a5 5 0 0 1 10 0v3M12 14v2',
};

@Component({
  selector: 'app-icon',
  host: { 'aria-hidden': 'true' },
  styles: [':host {display: inline-flex; flex: none; width: var(--icon, 20px)}'],
  template: `
    <svg viewBox="0 0 24 24" width="100%" stroke="currentColor" stroke-width="1.7"
      stroke-linecap="round" stroke-linejoin="round" [attr.fill]="name() === 'play' ? 'currentColor' : 'none'" [attr.stroke-width]="name() === 'pause' ? 3 : 1.7">
      <path [attr.d]="paths[name()]" />
    </svg>
  `,
})
export class Icon {
  readonly name = input.required<keyof typeof paths>();
  protected readonly paths = paths;
}
