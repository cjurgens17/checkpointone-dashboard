import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AsyncPipe, DatePipe } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ApplicationService } from '../../services/application.service';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';
import { getApplicationTypeMeta } from '../../helpers/client-type.helper';
import { ClientClassification } from '../../models/application.model';

@Component({
  selector: 'app-dashboard',
  imports: [AsyncPipe, DatePipe, ButtonModule, TableModule, TagModule],
  templateUrl: './dashboard.html',
})
export class Dashboard {
  private readonly applicationService = inject(ApplicationService);
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  readonly applications$ = this.applicationService.applications$;
  readonly currentUser$ = this.auth.currentUser$;
  readonly ClientClassification = ClientClassification;
  readonly getApplicationTypeMeta = getApplicationTypeMeta;

  createApplication(): void {
    this.router.navigateByUrl('/applications/new');
  }

  /**
   * Ends the authorization server's session as well as the local one — otherwise the next
   * sign-in would be silently approved from the server's still-live session cookie.
   */
  logout(): void {
    const logoutUrl = this.auth.logout();

    if (logoutUrl) {
      window.location.href = logoutUrl;
      return;
    }

    this.router.navigateByUrl('/login');
  }

  copyClientId(clientId: string): void {
    navigator.clipboard.writeText(clientId);
    this.notifications.info('Client ID copied to clipboard.');
  }
}
