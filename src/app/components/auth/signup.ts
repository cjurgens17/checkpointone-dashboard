import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';
import { AuthenticatedIdentity } from '../../models/user.model';

/**
 * First-time account setup, shown after the authorization server authenticates a developer we
 * have no local account for. Email and name are pre-filled from the id_token where the granted
 * scopes included them; company is always asked and always optional (CLAUDE.md §2).
 */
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

  readonly identity = signal<AuthenticatedIdentity | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    name: ['', Validators.required],
    company: [''],
  });

  ngOnInit(): void {
    this.auth.pendingIdentity$.subscribe((pendingIdentity) => {
      if (!pendingIdentity) {
        if (!this.auth.isAuthenticated) {
          this.router.navigateByUrl('/login');
        }
        return;
      }

      this.identity.set(pendingIdentity);
      this.form.patchValue({
        email: pendingIdentity.email ?? '',
        name: pendingIdentity.name ?? '',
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
