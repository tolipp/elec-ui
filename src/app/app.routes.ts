import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'inbox/me', pathMatch: 'full' },
  { path: 'inbox/:inboxId', loadComponent: () => import('./inbox/inbox-page').then((m) => m.InboxPage) },
  { path: 'case/:caseId', loadComponent: () => import('./case/case-page').then((m) => m.CasePage) },
  { path: '**', redirectTo: 'inbox/me' },
];
