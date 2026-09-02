import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';

/**
 * Where the CheckPointOne authorization server redirects back to after the developer signs in.
 *
 * The path must exactly match a redirect URI registered for this client — the server rejects
 * anything else before it ever issues a code.
 */
@Component({
  selector: 'app-callback',
  imports: [ProgressSpinnerModule],
  templateUrl: './callback.html',
})
export class Callback implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const failure = params.get('error_description') ?? params.get('error');
    const code = params.get('code');
    const state = params.get('state');

    if (failure) {
      this.fail(failure);
      return;
    }

    if (!code || !state) {
      this.fail('The authorization server did not return an authorization code.');
      return;
    }

    this.auth.handleCallback(code, state).subscribe({
      next: (returnTo) => this.router.navigateByUrl(returnTo),
      error: (error: Error) => this.fail(error.message),
    });
  }

  private fail(message: string): void {
    this.notifications.error(message, 'Sign-in failed');
    this.router.navigateByUrl('/login');
  }
}
