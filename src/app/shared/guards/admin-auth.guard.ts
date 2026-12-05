import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, take } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const adminAuthGuard: CanActivateFn = (_route, routerState) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.isAuthenticatedStream().pipe(
    take(1),
    map(isLoggedIn => isLoggedIn || router.createUrlTree(['/admin-login'], {
      queryParams: { returnUrl: routerState.url }
    }))
  );
};
