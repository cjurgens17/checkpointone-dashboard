import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { OAUTH_CONFIG } from './oauth.config';
import {
  AuthorizeOptions,
  IdTokenClaims,
  OAuthErrorResponse,
  PendingAuthRequest,
  TokenResponse,
} from '../models/oauth.model';
import { createCodeChallenge, decodeJwtClaims, generateCodeVerifier, generateState } from '../helpers/pkce.helper';

const TOKENS_STORAGE_KEY = 'checkpointone-dashboard.tokens';
const PENDING_REQUEST_KEY_PREFIX = 'checkpointone-dashboard.auth_request.';

/** An authorization request older than this is treated as abandoned. */
const PENDING_REQUEST_TTL_MS = 10 * 60 * 1000;

/**
 * A generic OAuth 2.0 / OIDC public client running the Authorization Code flow with PKCE.
 *
 * This service owns the *protocol*: building the authorize URL, holding the code verifier across
 * the redirect, exchanging the code, refreshing, and RP-initiated logout. It knows nothing about
 * developer accounts, dashboards or sign-up — that belongs to `AuthService`, which consumes this.
 * Everything server-specific arrives through `OAUTH_CONFIG`, so pointing the app at a different
 * authorization server is a config change, not a code change.
 *
 * No client secret is involved, by design: a browser app is a public client (RFC 8252 / OAuth 2.1),
 * and PKCE is what protects the code in place of a secret.
 */
@Injectable({ providedIn: 'root' })
export class OAuthClientService {
  private readonly config = inject(OAUTH_CONFIG);
  private readonly http = inject(HttpClient);

  private readonly tokensSubject = new BehaviorSubject<TokenResponse | null>(this.readStoredTokens());
  /** The current token set, or null when signed out. */
  readonly tokens$: Observable<TokenResponse | null> = this.tokensSubject.asObservable();

  get tokens(): TokenResponse | null {
    return this.tokensSubject.value;
  }

  get accessToken(): string | null {
    return this.tokensSubject.value?.access_token ?? null;
  }

  /** Claims from the current id_token, or null when there is none. */
  get idTokenClaims(): IdTokenClaims | null {
    const idToken = this.tokensSubject.value?.id_token;
    return idToken ? decodeJwtClaims(idToken) : null;
  }

  /**
   * Starts the Authorization Code flow by navigating the browser to the authorization server.
   * Resolves only if the redirect somehow doesn't happen — normally the page is gone by then.
   */
  async beginAuthorization(options: AuthorizeOptions = {}): Promise<void> {
    const { url } = await this.createAuthorizationRequest(options);
    window.location.href = url;
  }

  /**
   * Builds the authorize URL and persists the matching code verifier under its `state`.
   *
   * Exposed separately from {@link beginAuthorization} so the URL can be inspected or tested
   * without navigating away.
   */
  async createAuthorizationRequest(
    options: AuthorizeOptions = {},
  ): Promise<{ url: string; state: string }> {
    const state = generateState();
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = await createCodeChallenge(codeVerifier, this.config.codeChallengeEncoding);

    this.savePendingRequest(state, {
      codeVerifier,
      returnTo: options.returnTo ?? '/dashboard',
      createdAt: Date.now(),
    });

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      scope: this.config.scope,
      audience: this.config.audience,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });

    const connection = options.connection ?? this.config.connection;
    if (connection) params.set('connection', connection);
    if (options.screenHint) params.set('screen_hint', options.screenHint);
    if (options.prompt) params.set('prompt', options.prompt);

    return { url: `${this.config.authorizeEndpoint}?${params.toString()}`, state };
  }

  /**
   * Exchanges an authorization code for tokens, verifying `state` against the request we started.
   *
   * A `state` with no stored verifier means this callback doesn't correspond to a flow this tab
   * began — a replayed or forged redirect — so the exchange is refused.
   */
  exchangeCode(code: string, state: string): Observable<{ tokens: TokenResponse; returnTo: string }> {
    const pending = this.takePendingRequest(state);

    if (!pending) {
      return throwError(
        () => new Error('Sign-in could not be verified. Please start again from the login page.'),
      );
    }

    if (Date.now() - pending.createdAt > PENDING_REQUEST_TTL_MS) {
      return throwError(() => new Error('This sign-in request expired. Please try again.'));
    }

    return this.postToTokenEndpoint({
      grant_type: 'authorization_code',
      client_id: this.config.clientId,
      audience: this.config.audience,
      redirect_uri: this.config.redirectUri,
      code,
      code_verifier: pending.codeVerifier,
    }).pipe(
      tap((tokens) => this.setTokens(tokens)),
      map((tokens) => ({ tokens, returnTo: pending.returnTo })),
    );
  }

  /**
   * Redeems the refresh token for a new token set. The server rotates refresh tokens, so the
   * response replaces the stored set entirely.
   */
  refresh(): Observable<TokenResponse> {
    const refreshToken = this.tokensSubject.value?.refresh_token;

    if (!refreshToken) {
      return throwError(() => new Error('No refresh token available. Please sign in again.'));
    }

    return this.postToTokenEndpoint({
      grant_type: 'refresh_token',
      client_id: this.config.clientId,
      audience: this.config.audience,
      refresh_token: refreshToken,
    }).pipe(tap((tokens) => this.setTokens(tokens)));
  }

  /**
   * The RP-initiated logout URL (OIDC RP-Initiated Logout 1.0), which ends the *authorization
   * server's* session. Returns null when there's no id_token to present as `id_token_hint`,
   * since the server requires one.
   */
  buildLogoutUrl(): string | null {
    const idToken = this.tokensSubject.value?.id_token;
    if (!idToken) return null;

    const params = new URLSearchParams({
      client_id: this.config.clientId,
      post_logout_redirect_uri: this.config.postLogoutRedirectUri,
      id_token_hint: idToken,
    });

    return `${this.config.endSessionEndpoint}?${params.toString()}`;
  }

  /** Drops the local token set. Does not touch the authorization server's session. */
  clearTokens(): void {
    this.tokensSubject.next(null);
    localStorage.removeItem(TOKENS_STORAGE_KEY);
  }

  /**
   * The token endpoint takes a JSON body rather than the `application/x-www-form-urlencoded`
   * body of RFC 6749 §4.1.3 — a deviation on this server's part, matched here deliberately.
   */
  private postToTokenEndpoint(body: Record<string, string>): Observable<TokenResponse> {
    return this.http
      .post<TokenResponse>(this.config.tokenEndpoint, body, {
        withCredentials: this.config.withCredentials,
      })
      .pipe(catchError((error: HttpErrorResponse) => throwError(() => toOAuthError(error))));
  }

  private setTokens(tokens: TokenResponse): void {
    this.tokensSubject.next(tokens);
    localStorage.setItem(TOKENS_STORAGE_KEY, JSON.stringify(tokens));
  }

  private readStoredTokens(): TokenResponse | null {
    const raw = localStorage.getItem(TOKENS_STORAGE_KEY);
    if (!raw) return null;

    try {
      return JSON.parse(raw) as TokenResponse;
    } catch {
      localStorage.removeItem(TOKENS_STORAGE_KEY);
      return null;
    }
  }

  private savePendingRequest(state: string, request: PendingAuthRequest): void {
    sessionStorage.setItem(PENDING_REQUEST_KEY_PREFIX + state, JSON.stringify(request));
  }

  /** Reads and removes the pending request, so a code can only be exchanged once. */
  private takePendingRequest(state: string): PendingAuthRequest | null {
    const key = PENDING_REQUEST_KEY_PREFIX + state;
    const raw = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);

    if (!raw) return null;

    try {
      return JSON.parse(raw) as PendingAuthRequest;
    } catch {
      return null;
    }
  }
}

/** Turns an HTTP failure into an Error carrying the server's `error_description` when present. */
function toOAuthError(error: HttpErrorResponse): Error {
  const body = error.error as OAuthErrorResponse | null;

  if (body?.error) {
    return new Error(body.error_description ?? body.error);
  }

  if (error.status === 0) {
    return new Error('Could not reach the authorization server. Is it running?');
  }

  return new Error(error.message);
}
