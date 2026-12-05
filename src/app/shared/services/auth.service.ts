import { computed, inject, Injectable, Signal } from '@angular/core';
import { Auth, authState, signInWithEmailAndPassword, signOut, User } from '@angular/fire/auth';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly firebaseAuth: Auth = inject(Auth);

  public readonly currentUser: Signal<User | null | undefined> = toSignal(
    authState(this.firebaseAuth),
    { initialValue: undefined }
  );

  public readonly isAuthReady: Signal<boolean> = computed(
    () => this.currentUser() !== undefined
  );

  public readonly isAuthenticated: Signal<boolean> = computed(
    () => Boolean(this.currentUser())
  );

  public isAuthenticatedStream(): Observable<boolean> {
    return authState(this.firebaseAuth).pipe(map(firebaseUser => Boolean(firebaseUser)));
  }

  public async signInWithEmail(emailAddress: string, passwordText: string): Promise<void> {
    await signInWithEmailAndPassword(this.firebaseAuth, emailAddress.trim(), passwordText);
  }

  public async signOutUser(): Promise<void> {
    await signOut(this.firebaseAuth);
  }
}
