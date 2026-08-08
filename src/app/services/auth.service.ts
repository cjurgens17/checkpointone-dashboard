import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { GitHubProfile, SignUpDetails, User } from '../models/user.model';

const SESSION_STORAGE_KEY = 'developer-dashboard.session';
const ACCOUNTS_STORAGE_KEY = 'developer-dashboard.accounts';
const ACCESS_TOKEN_STORAGE_KEY = 'developer-dashboard.github_access_token';
const OAUTH_STATE_STORAGE_KEY = 'developer-dashboard.github_oauth_state';

interface GitHubCallbackResponse {
  accessToken: string;
  profile: GitHubProfile;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly currentUserSubject = new BehaviorSubject<User | null>(null);
  /** The signed-in developer account, or null when logged out. */
  readonly currentUser$: Observable<User | null> = this.currentUserSubject.asObservable();

  private readonly pendingProfileSubject = new BehaviorSubject<GitHubProfile | null>(null);
  /** Set once GitHub auth succeeds for a first-time user, until they complete sign-up. */
  readonly pendingProfile$: Observable<GitHubProfile | null> =
    this.pendingProfileSubject.asObservable();

  constructor() {
    this.restoreSession();
  }

  get isAuthenticated(): boolean {
    return this.currentUserSubject.value !== null;
  }

  /** Starts the GitHub OAuth Authorization Code flow by navigating the browser to GitHub. */
  redirectToGitHub(): void {
    const state = crypto.randomUUID();
    sessionStorage.setItem(OAUTH_STATE_STORAGE_KEY, state);

    const params = new URLSearchParams({
      client_id: environment.githubClientId,
      redirect_uri: environment.githubRedirectUri,
      scope: 'read:user user:email',
      state,
    });

    window.location.href = `https://github.com/login/oauth/authorize?${params.toString()}`;
  }

  /**
   * Completes the flow once GitHub redirects back with a `code`. The code-for-token exchange
   * can't happen in the browser — GitHub's token endpoint blocks CORS and the exchange needs
   * the client_secret — so this calls our own proxy in server/ instead.
   */
  handleGitHubCallback(code: string, state: string): Observable<GitHubProfile> {
    const expectedState = sessionStorage.getItem(OAUTH_STATE_STORAGE_KEY);
    sessionStorage.removeItem(OAUTH_STATE_STORAGE_KEY);

    if (!expectedState || state !== expectedState) {
      return throwError(() => new Error('GitHub sign-in failed: request could not be verified. Please try again.'));
    }

    return this.http
      .post<GitHubCallbackResponse>(`${environment.authApiBaseUrl}/api/auth/github/callback`, { code })
      .pipe(
        tap(({ accessToken, profile }) => {
          localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, accessToken);
          this.handleGitHubProfile(profile);
        }),
        map(({ profile }) => profile),
      );
  }

  /** The GitHub access token from the most recent sign-in, if any. */
  getGitHubAccessToken(): string | null {
    return localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
  }

  /** Finishes account creation for a first-time user and starts their session. */
  completeSignUp(details: SignUpDetails): void {
    const profile = this.pendingProfileSubject.value;
    if (!profile) {
      throw new Error('No pending GitHub profile to complete sign-up for.');
    }

    const user: User = {
      id: crypto.randomUUID(),
      email: details.email,
      name: details.name,
      company: details.company,
      githubLogin: profile.login,
      githubAvatarUrl: profile.avatarUrl,
      createdAt: new Date().toISOString(),
    };

    this.saveAccount(user);
    this.pendingProfileSubject.next(null);
    this.setSession(user);
  }

  logout(): void {
    this.currentUserSubject.next(null);
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
  }

  private handleGitHubProfile(profile: GitHubProfile): void {
    const existing = this.findAccountByGitHubLogin(profile.login);
    if (existing) {
      this.setSession(existing);
    } else {
      this.pendingProfileSubject.next(profile);
    }
  }

  private setSession(user: User): void {
    this.currentUserSubject.next(user);
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
  }

  private restoreSession(): void {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) {
      this.currentUserSubject.next(JSON.parse(raw) as User);
    }
  }

  private findAccountByGitHubLogin(login: string): User | null {
    return this.loadAccounts().find((account) => account.githubLogin === login) ?? null;
  }

  private saveAccount(user: User): void {
    const accounts = this.loadAccounts();
    accounts.push(user);
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  }

  private loadAccounts(): User[] {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User[]) : [];
  }
}
