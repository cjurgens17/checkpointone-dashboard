import { Routes } from '@angular/router';
import { authGuard } from './services/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'login',
    loadComponent: () => import('./components/auth/login').then((m) => m.Login),
  },
  {
    // Must match the redirect URI registered for this client on the authorization server.
    path: 'callback',
    loadComponent: () => import('./components/auth/callback').then((m) => m.Callback),
  },
  {
    // Must match the logout URI registered for this client on the authorization server.
    path: 'logout',
    loadComponent: () => import('./components/auth/logout').then((m) => m.Logout),
  },
  {
    path: 'signup',
    loadComponent: () => import('./components/auth/signup').then((m) => m.SignUp),
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./components/dashboard/dashboard').then((m) => m.Dashboard),
    canActivate: [authGuard],
  },
  {
    path: 'applications/new',
    loadComponent: () =>
      import('./components/applications/create-application-wizard').then((m) => m.CreateApplicationWizard),
    canActivate: [authGuard],
  },
  { path: '**', redirectTo: 'dashboard' },
];
