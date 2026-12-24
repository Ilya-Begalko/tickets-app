import { Component, computed, input, output, signal, viewChild } from '@angular/core';
import { CityPicker } from './city-picker';
import { concertDetails, concerts } from './concerts';
import { copy, Locale } from './copy';
import { Icon } from './icon';
import { Reveal } from './reveal';

@Component({
  selector: 'app-schedule',
  imports: [Icon, CityPicker, Reveal],
  templateUrl: './schedule.html',
  styleUrl: './schedule.scss',
})
export class Schedule {
  private readonly picker = viewChild.required(CityPicker);
  readonly locale = input.required<Locale>();
  readonly select = output<{ id: string; trigger: HTMLButtonElement }>();
  protected readonly text = computed(() => copy[this.locale()]);
  protected readonly city = signal('');
  protected readonly options = computed(() => concerts.map(show => {
    const details = concertDetails(show, this.locale());
    return { id: show.id, label: show.city[this.locale()], meta: `${details.day} ${details.month}` };
  }));
  protected readonly rows = computed(() => concerts
    .filter(show => !this.city() || this.city() === show.id)
    .map(show => concertDetails(show, this.locale())));

  focusFilter() {
    this.picker().focus();
  }
}
