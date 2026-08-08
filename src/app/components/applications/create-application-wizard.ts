import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { StepperModule } from 'primeng/stepper';
import { ApplicationService } from '../../services/application.service';
import { NotificationService } from '../../services/notification.service';
import { urlValidator } from '../../helpers/validators';
import { getApplicationTypeMeta, issuesClientSecret, listApplicationTypes } from '../../helpers/client-type.helper';
import { Application, ApplicationType } from '../../models/application.model';

@Component({
  selector: 'app-create-application-wizard',
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule, StepperModule],
  templateUrl: './create-application-wizard.html',
})
export class CreateApplicationWizard implements OnDestroy {
  private readonly applicationService = inject(ApplicationService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  readonly applicationTypes = listApplicationTypes();
  readonly getApplicationTypeMeta = getApplicationTypeMeta;

  readonly selectedType = signal<ApplicationType | null>(null);
  readonly createdApplication = signal<Application | null>(null);

  readonly detailsForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    homeUrl: ['', [Validators.required, urlValidator()]],
    redirectUri: ['', [Validators.required, urlValidator()]],
  });

  selectType(type: ApplicationType): void {
    this.selectedType.set(type);
  }

  issuesSecret(): boolean {
    return this.selectedType() ? issuesClientSecret(this.selectedType()!) : false;
  }

  createApplication(activateCallback: (step: number) => void): void {
    if (this.detailsForm.invalid || !this.selectedType()) {
      this.detailsForm.markAllAsTouched();
      return;
    }

    const { name, homeUrl, redirectUri } = this.detailsForm.getRawValue();
    const application = this.applicationService.create({
      name,
      homeUrl,
      redirectUri,
      type: this.selectedType()!,
    });

    this.createdApplication.set(application);
    this.notifications.success(`"${application.name}" was registered successfully.`);
    activateCallback(3);
  }

  copyToClipboard(value: string, label: string): void {
    navigator.clipboard.writeText(value);
    this.notifications.info(`${label} copied to clipboard.`);
  }

  goToDashboard(): void {
    this.router.navigateByUrl('/dashboard');
  }

  /** The result screen is a one-time reveal: once this component tears down, the secret is gone for good. */
  ngOnDestroy(): void {
    const application = this.createdApplication();
    if (application) {
      this.createdApplication.set({ ...application, clientSecret: undefined });
    }
  }
}
