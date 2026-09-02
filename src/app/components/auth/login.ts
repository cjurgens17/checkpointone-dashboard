import { Component, inject, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-login',
  imports: [ButtonModule],
  templateUrl: './login.html',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);

  /** Guards against a double click in the moment before the browser navigates away. */
  readonly isRedirecting = signal(false);

  signIn(): void {
    this.start(() => this.auth.login());
  }

  createAccount(): void {
    this.start(() => this.auth.signUp());
  }

  /**
   * Both entry points hand the browser to the authorization server; they differ only in which
   * screen it opens on. A rejected promise means the redirect never happened, so the button has
   * to be released again.
   */
  private start(begin: () => Promise<void>): void {
    this.isRedirecting.set(true);

    begin().catch((error: Error) => {
      this.isRedirecting.set(false);
      this.notifications.error(error.message, 'Could not start sign-in');
    });
  }
}
