import { Component, computed, ElementRef, input, model, signal, viewChild } from '@angular/core';
import { Icon } from './icon';

export interface CityOption { id: string; label: string; meta: string }

@Component({
  selector: 'app-city-picker',
  imports: [Icon],
  host: { '(document:pointerdown)': 'outside($event)' },
  template: `
    <button #trigger class="trigger" [class.open]="open()" aria-haspopup="listbox" [attr.aria-expanded]="open()"
      [attr.aria-label]="label() + ': ' + current()" (click)="toggle()" (keydown)="triggerKey($event)">
      <app-icon name="pin" />
      <span>{{ current() }}</span>
      <app-icon name="chevron" class="chev" />
    </button>
    @if (open()) {
      <ul #list role="listbox" tabindex="-1" [attr.aria-label]="label()"
        [attr.aria-activedescendant]="'city-' + cursor()" (keydown)="listKey($event)">
        @for (option of all(); track option.id; let i = $index) {
          <li role="option" [id]="'city-' + i" [attr.aria-selected]="option.id === value()"
            [class.cursor]="i === cursor()" [style.--d]="i * 35 + 'ms'"
            (pointerenter)="cursor.set(i)" (click)="pick(i)">
            <span>{{ option.label }}</span>
            <small>{{ option.meta }}</small>
            @if (option.id === value()) { <app-icon name="check" /> }
          </li>
        }
      </ul>
    }
  `,
  styleUrl: './city-picker.scss',
})
export class CityPicker {
  private readonly host = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly list = viewChild<ElementRef<HTMLUListElement>>('list');
  readonly options = input.required<CityOption[]>();
  readonly allLabel = input.required<string>();
  readonly label = input.required<string>();
  readonly value = model('');
  protected readonly open = signal(false);
  protected readonly cursor = signal(0);
  protected readonly all = computed(() => [{ id: '', label: this.allLabel(), meta: '' }, ...this.options()]);
  protected readonly current = computed(() => this.all().find(o => o.id === this.value())?.label ?? this.allLabel());

  focus() {
    this.host().nativeElement.focus({ preventScroll: true });
  }

  protected toggle() {
    if (this.open()) return this.close();
    this.cursor.set(Math.max(0, this.all().findIndex(o => o.id === this.value())));
    this.open.set(true);
    requestAnimationFrame(() => this.list()?.nativeElement.focus());
  }

  protected close(refocus = true) {
    this.open.set(false);
    if (refocus) this.focus();
  }

  protected pick(index: number) {
    this.value.set(this.all()[index].id);
    this.close();
  }

  protected triggerKey(event: KeyboardEvent) {
    if (['ArrowDown', 'ArrowUp'].includes(event.key) && !this.open()) {
      event.preventDefault();
      this.toggle();
    }
  }

  protected listKey(event: KeyboardEvent) {
    const last = this.all().length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(last, this.cursor() + 1), ArrowUp: Math.max(0, this.cursor() - 1), Home: 0, End: last,
    };
    if (event.key in moves) this.cursor.set(moves[event.key]);
    else if (event.key === 'Enter' || event.key === ' ') this.pick(this.cursor());
    else if (event.key === 'Escape') { event.stopPropagation(); this.close(); }
    else if (event.key === 'Tab') return this.close(false);
    else return;
    event.preventDefault();
  }

  protected outside(event: PointerEvent) {
    const root = this.host().nativeElement.parentElement!;
    if (this.open() && !root.contains(event.target as Node)) this.close(false);
  }
}
