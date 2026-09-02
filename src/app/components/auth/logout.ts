import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';

/**
 * Where the authorization server redirects back to after it ends its own session.
 *
 * The local session is already gone by the time this renders — `AuthService.logout()` clears it
 * before handing the browser to the server — so this page only confirms the result. Its path must
 * match a logout URI registered for this client.
 */
@Component({
  selector: 'app-logout',
  imports: [ButtonModule],
  templateUrl: './logout.html',
})
export class Logout {
  private readonly router = inject(Router);

  signInAgain(): void {
    this.router.navigateByUrl('/login');
  }
}
