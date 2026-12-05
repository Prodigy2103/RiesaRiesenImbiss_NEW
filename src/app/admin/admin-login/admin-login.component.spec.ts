import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { AdminLoginComponent } from './admin-login.component';
import { AuthService } from '../../shared/services/auth.service';

describe('AdminLoginComponent', () => {
  let component: AdminLoginComponent;
  let fixture: ComponentFixture<AdminLoginComponent>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let router: Router;

  beforeEach(async () => {
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', ['signInWithEmail']);
    authServiceSpy.signInWithEmail.and.resolveTo();

    await TestBed.configureTestingModule({
      imports: [AdminLoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: { get: () => '/riesa-admin-archive' } }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminLoginComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    fixture.detectChanges();
  });

  it('sollte ohne E-Mail oder Passwort eine Fehlermeldung anzeigen', async () => {
    await component.handleLogin();
    expect(component.errorMessage()).toBe('Bitte E-Mail-Adresse und Passwort eingeben.');
    expect(authServiceSpy.signInWithEmail).not.toHaveBeenCalled();
  });

  it('sollte nach erfolgreichem Login zur returnUrl navigieren', async () => {
    component.emailAddress.set('kueche@riesenimbiss.de');
    component.passwordText.set('sicheres-passwort');

    await component.handleLogin();

    expect(authServiceSpy.signInWithEmail).toHaveBeenCalledWith('kueche@riesenimbiss.de', 'sicheres-passwort');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/riesa-admin-archive');
    expect(component.isSubmitting()).toBeFalse();
  });

  it('sollte bei Login-Fehler eine verständliche Fehlermeldung setzen', async () => {
    authServiceSpy.signInWithEmail.and.rejectWith(new Error('auth/invalid-credential'));
    component.emailAddress.set('kueche@riesenimbiss.de');
    component.passwordText.set('falsches-passwort');

    await component.handleLogin();

    expect(component.errorMessage()).toBe('Anmeldung fehlgeschlagen. Bitte Zugangsdaten prüfen.');
    expect(component.isSubmitting()).toBeFalse();
  });
});
