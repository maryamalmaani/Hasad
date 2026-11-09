import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn || inject(Router).createUrlTree(['/login']);
};

/** Only lets the listed roles in; everyone else is sent to the dashboard. */
export const roleGuard = (roles: string[]): CanActivateFn => () => {
  const auth = inject(AuthService);
  // Pending users go to their account page; everyone else to the dashboard.
  const home = auth.isPending ? '/account' : '/dashboard';
  return (auth.user && roles.includes(auth.user.role)) || inject(Router).createUrlTree([home]);
};
