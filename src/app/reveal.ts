import { afterNextRender, DestroyRef, Directive, ElementRef, inject } from '@angular/core';

@Directive({ selector: '[reveal]', host: { class: 'reveal' } })
export class Reveal {
  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        element.classList.add('shown');
        observer.disconnect();
        // The reveal clip would otherwise crop popovers opened inside the block.
        setTimeout(() => element.classList.add('done'), 1300 + (parseFloat(element.style.getPropertyValue('--d')) || 0));
      }, { rootMargin: '0px 0px -12% 0px' });
      observer.observe(element);
      destroy.onDestroy(() => observer.disconnect());
    });
  }
}
