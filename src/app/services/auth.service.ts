import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { map } from 'rxjs/operators';
import { OAuthClientService } from './oauth-client.service';
import { AuthorizeOptions, IdTokenClaims } from '../models/oauth.model';
import { AuthenticatedIdentity, SignUpDetails, User } from '../models/user.model';

const SESSION_STORAGE_KEY = 'checkpointone-dashboard.session';
const ACCOUNTS_STORAGE_KEY = 'checkpointone-dashboard.accounts';

/**
 * Session state for the dashboard.
 *
 * The OAuth protocol itself lives in {@link OAuthClientService}; this service sits on top and
 * answers the questions the app actually asks — who is signed in, do they have an account here
 * yet, and what happens on sign-out. Components talk to this, never to the OAuth client directly.
 *
 * Accounts are still kept client-side (CLAUDE.md §6): the authorization server authenticates the
 * developer, but the dashboard's own account records have no backend yet. When one exists, only
 * the private storage methods below change.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly oauth = inject(OAuthClientService);

  private readonly currentUserSubject = new BehaviorSubject<User | null>(null);
  /** The signed-in developer account, or null when logged out. */
  readonly currentUser$: Observable<User | null> = this.currentUserSubject.asObservable();

  private readonly pendingIdentitySubject = new BehaviorSubject<AuthenticatedIdentity | null>(null);
  /** Set once authentication succeeds for a first-time user, until they complete sign-up. */
  readonly pendingIdentity$: Observable<AuthenticatedIdentity | null> =
    this.pendingIdentitySubject.asObservable();

  constructor() {
    this.restoreSession();
  }

  get isAuthenticated(): boolean {
    return this.currentUserSubject.value !== null;
  }

  /** Sends the browser to the authorization server to sign in. */
  login(options: AuthorizeOptions = {}): Promise<void> {
    return this.oauth.beginAuthorization(options);
  }

  /** Sends the browser to the authorization server's registration screen. */
  signUp(options: AuthorizeOptions = {}): Promise<void> {
    return this.oauth.beginAuthorization({ ...options, screenHint: 'signup' });
  }

  /**
   * Completes the flow once the authorization server redirects back with a `code`.
   *
   * Emits the route to continue to: the dashboard for a returning developer, or `/signup` for a
   * first-time one, who still owes us the minimal account details in CLAUDE.md §2.
   */
  handleCallback(code: string, state: string): Observable<string> {
    return this.oauth.exchangeCode(code, state).pipe(
      map(({ returnTo }) => {
        const claims = this.oauth.idTokenClaims;

        if (!claims) {
          throw new Error('The authorization server did not return an identity token.');
        }

        const identity = toIdentity(claims);
        const account = this.findAccountBySub(identity.sub);

        if (account) {
          this.setSession(account);
          return returnTo;
        }

        this.pendingIdentitySubject.next(identity);
        return '/signup';
      }),
    );
  }

  /** Finishes account creation for a first-time developer and starts their session. */
  completeSignUp(details: SignUpDetails): void {
    const identity = this.pendingIdentitySubject.value;

    if (!identity) {
      throw new Error('No pending identity to complete sign-up for.');
    }

    const user: User = {
      id: crypto.randomUUID(),
      email: details.email,
      name: details.name,
      company: details.company,
      sub: identity.sub,
      pictureUrl: identity.pictureUrl ?? undefined,
      createdAt: new Date().toISOString(),
    };

    this.saveAccount(user);
    this.pendingIdentitySubject.next(null);
    this.setSession(user);
  }

  /**
   * Ends the local session and returns the URL that ends the authorization server's session too.
   *
   * Signing out of the dashboard alone would leave the server's session cookie intact, so the
   * next sign-in would silently succeed without a prompt. Callers should navigate to the returned
   * URL; null means there was no id_token to present and only the local session was cleared.
   */
  logout(): string | null {
    const logoutUrl = this.oauth.buildLogoutUrl();

    this.currentUserSubject.next(null);
    this.pendingIdentitySubject.next(null);
    localStorage.removeItem(SESSION_STORAGE_KEY);
    this.oauth.clearTokens();

    return logoutUrl;
  }

  /** The current access token, for calling APIs that accept it. */
  getAccessToken(): string | null {
    return this.oauth.accessToken;
  }

  /** Redeems the refresh token for a fresh token set, when `offline_access` was granted. */
  refreshSession(): Observable<void> {
    if (!this.isAuthenticated) {
      return throwError(() => new Error('Not signed in.'));
    }

    return this.oauth.refresh().pipe(map(() => undefined));
  }

  private setSession(user: User): void {
    this.currentUserSubject.next(user);
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
  }

  private restoreSession(): void {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return;

    try {
      this.currentUserSubject.next(JSON.parse(raw) as User);
    } catch {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }

  private findAccountBySub(sub: string): User | null {
    return this.loadAccounts().find((account) => account.sub === sub) ?? null;
  }

  private saveAccount(user: User): void {
    const accounts = this.loadAccounts();
    accounts.push(user);
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  }

  private loadAccounts(): User[] {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];

    try {
      return JSON.parse(raw) as User[];
    } catch {
      return [];
    }
  }
}

/** Narrows the id_token's claim set down to the identity fields the dashboard displays. */
function toIdentity(claims: IdTokenClaims): AuthenticatedIdentity {
  return {
    sub: claims.sub,
    email: claims.email ?? null,
    name: claims.name ?? claims.nickname ?? claims.preferred_username ?? null,
    pictureUrl: claims.picture ?? null,
  };
}
