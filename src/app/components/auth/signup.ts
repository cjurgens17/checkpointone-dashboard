import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';
import { GitHubProfile } from '../../models/user.model';

@Component({
  selector: 'app-signup',
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule],
  templateUrl: './signup.html',
})
export class SignUp implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  readonly profile = signal<GitHubProfile | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    name: ['', Validators.required],
    company: [''],
  });

  ngOnInit(): void {
    this.auth.pendingProfile$.subscribe((pendingProfile) => {
      if (!pendingProfile) {
        if (!this.auth.isAuthenticated) {
          this.router.navigateByUrl('/login');
        }
        return;
      }

      this.profile.set(pendingProfile);
      this.form.patchValue({
        email: pendingProfile.email ?? '',
        name: pendingProfile.name ?? '',
      });
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, name, company } = this.form.getRawValue();
    this.auth.completeSignUp({ email, name, company: company || undefined });
    this.notifications.success(`Welcome, ${name}!`);
    this.router.navigateByUrl('/dashboard');
  }
}
