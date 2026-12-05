import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { firstValueFrom, Observable, of } from 'rxjs';
import { adminAuthGuard } from './admin-auth.guard';
import { AuthService } from '../services/auth.service';

describe('adminAuthGuard', () => {
  it('sollte Zugriff erlauben, wenn der Admin eingeloggt ist', async () => {
    const authServiceMock = { isAuthenticatedStream: () => of(true) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceMock }
      ]
    });

    const routeSnapshot = {} as ActivatedRouteSnapshot;
    const stateSnapshot = { url: '/kitchen-internal' } as RouterStateSnapshot;
    const result$ = TestBed.runInInjectionContext(() =>
      adminAuthGuard(routeSnapshot, stateSnapshot)
    ) as Observable<boolean | UrlTree>;

    const guardOutcome = await firstValueFrom(result$);
    expect(guardOutcome).toBeTrue();
  });

  it('sollte nicht eingeloggte Nutzer auf /admin-login mit returnUrl umleiten', async () => {
    const authServiceMock = { isAuthenticatedStream: () => of(false) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceMock }
      ]
    });

    const router = TestBed.inject(Router);
    const routeSnapshot = {} as ActivatedRouteSnapshot;
    const stateSnapshot = { url: '/riesa-admin-archive' } as RouterStateSnapshot;
    const result$ = TestBed.runInInjectionContext(() =>
      adminAuthGuard(routeSnapshot, stateSnapshot)
    ) as Observable<boolean | UrlTree>;

    const guardOutcome = await firstValueFrom(result$);
    expect(guardOutcome instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(guardOutcome as UrlTree)).toBe('/admin-login?returnUrl=%2Friesa-admin-archive');
  });
});
