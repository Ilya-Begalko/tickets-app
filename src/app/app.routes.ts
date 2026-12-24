import { Routes } from '@angular/router';
import { App } from './app';

export const routes: Routes = [
  {
    path: ':locale',
    canMatch: [(_, segments) => ['ru', 'en'].includes(segments[0].path)],
    component: App,
  },
  { path: '**', redirectTo: 'ru' },
];
