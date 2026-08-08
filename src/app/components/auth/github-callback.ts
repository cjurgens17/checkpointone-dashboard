import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';

/** Where GitHub redirects back to after the user approves (or denies) access. */
@Component({
  selector: 'app-github-callback',
  imports: [ProgressSpinnerModule],
  templateUrl: './github-callback.html',
})
export class GitHubCallback implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const deniedReason = params.get('error_description') ?? params.get('error');
    const code = params.get('code');
    const state = params.get('state');

    if (deniedReason) {
      this.fail(deniedReason);
      return;
    }

    if (!code || !state) {
      this.fail('GitHub did not return an authorization code.');
      return;
    }

    this.auth.handleGitHubCallback(code, state).subscribe({
      next: () => {
        this.router.navigateByUrl(this.auth.isAuthenticated ? '/dashboard' : '/signup');
      },
      error: (err: HttpErrorResponse | Error) => {
        const message = err instanceof HttpErrorResponse ? (err.error?.error ?? err.message) : err.message;
        this.fail(message);
      },
    });
  }

  private fail(message: string): void {
    this.notifications.error(message, 'GitHub sign-in failed');
    this.router.navigateByUrl('/login');
  }
}
