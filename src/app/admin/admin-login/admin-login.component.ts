import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../shared/services/auth.service';
import { NeonButtonComponent } from '../../shared/ui/neon-button/neon-button.component';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [FormsModule, NeonButtonComponent],
  templateUrl: './admin-login.component.html',
  styleUrl: './admin-login.component.scss'
})
export class AdminLoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);

  public emailAddress = signal('');
  public passwordText = signal('');
  public isSubmitting = signal(false);
  public errorMessage = signal<string | null>(null);

  public async handleLogin(): Promise<void> {
    if (!this.emailAddress().trim() || !this.passwordText()) {
      this.errorMessage.set('Bitte E-Mail-Adresse und Passwort eingeben.');
      return;
    }
    await this.executeLogin();
  }

  private async executeLogin(): Promise<void> {
    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    try {
      await this.authService.signInWithEmail(this.emailAddress(), this.passwordText());
      await this.router.navigateByUrl(this.resolveReturnUrl());
    } catch (loginError) {
      console.error('Admin login error:', loginError);
      this.errorMessage.set('Anmeldung fehlgeschlagen. Bitte Zugangsdaten prüfen.');
    } finally {
      this.isSubmitting.set(false);
    }
  }

  private resolveReturnUrl(): string {
    const rawTarget = this.activatedRoute.snapshot.queryParamMap.get('returnUrl') || '';
    const isSafeLocalPath = rawTarget.startsWith('/') && !rawTarget.startsWith('//');
    return isSafeLocalPath ? rawTarget : '/kitchen-internal';
  }
}
