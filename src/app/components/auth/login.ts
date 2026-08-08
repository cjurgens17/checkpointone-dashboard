import { Component, inject, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ButtonModule],
  templateUrl: './login.html',
})
export class Login {
  private readonly auth = inject(AuthService);

  /** Guards against a double click in the moment before the browser navigates to GitHub. */
  readonly isRedirecting = signal(false);

  continueWithGitHub(): void {
    this.isRedirecting.set(true);
    this.auth.redirectToGitHub();
  }
}
