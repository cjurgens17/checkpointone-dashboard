/**
 * Provider-agnostic OAuth 2.0 / OIDC types. Nothing in here is specific to CheckPointOne —
 * the concrete endpoints and quirks arrive through `OAuthConfig` at DI time, so swapping in a
 * different authorization server means supplying a different config, not editing this file.
 */

/**
 * How the PKCE `code_challenge` is derived from the verifier.
 *
 * RFC 7636 specifies `base64url` (BASE64URL(SHA256(verifier))). The CheckPointOne server
 * compares against `hashlib.sha256(verifier).hexdigest()`, so it needs `hex`. Both advertise
 * themselves as `S256` on the wire; only the encoding of the digest differs.
 */
export type CodeChallengeEncoding = 'base64url' | 'hex';

/** Everything the OAuth client needs to talk to one authorization server. */
export interface OAuthConfig {
  /** Token issuer, e.g. `http://localhost:5000`. Used to validate the `iss` claim. */
  issuer: string;
  authorizeEndpoint: string;
  tokenEndpoint: string;
  /** RP-initiated logout endpoint (OIDC `end_session_endpoint`). */
  endSessionEndpoint: string;
  /** Public client identifier registered with the authorization server. */
  clientId: string;
  /** Must exactly match one of the redirect URIs registered for `clientId`. */
  redirectUri: string;
  /** Must exactly match one of the logout URIs registered for `clientId`. */
  postLogoutRedirectUri: string;
  /** Resource server the issued access token is intended for. */
  audience: string;
  /** Space-delimited scopes. Must include `openid` for an id_token to be issued. */
  scope: string;
  /** Identity provider to authenticate against, e.g. `Username-Password-Authentication`. */
  connection?: string;
  codeChallengeEncoding: CodeChallengeEncoding;
  /**
   * Send cookies on token/logout requests. Needed when the authorization server correlates
   * its own session cookie with the exchange.
   */
  withCredentials: boolean;
}

/** Per-request overrides for a single authorization redirect. */
export interface AuthorizeOptions {
  /** Overrides `OAuthConfig.connection` for this request only. */
  connection?: string;
  /** `login` shows the sign-in screen, `signup` the registration screen. */
  screenHint?: 'login' | 'signup' | 'passkey';
  /** `login` forces re-authentication even when the server already has a session. */
  prompt?: 'login' | 'none' | 'consent' | 'select_account';
  /** Route to return to once the callback completes. Defaults to `/dashboard`. */
  returnTo?: string;
}

/** The in-flight authorization request, held across the redirect and keyed by `state`. */
export interface PendingAuthRequest {
  codeVerifier: string;
  returnTo: string;
  createdAt: number;
}

/** A successful response from the token endpoint. */
export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  id_token?: string;
  refresh_token?: string;
  scope?: string;
}

/** An RFC 6749 §5.2 error response. */
export interface OAuthErrorResponse {
  error: string;
  error_description?: string;
}

/** Standard OIDC id_token claims, plus whatever else the provider chooses to include. */
export interface IdTokenClaims {
  iss: string;
  sub: string;
  aud: string;
  exp: number;
  iat: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
  given_name?: string;
  family_name?: string;
  nickname?: string;
  preferred_username?: string;
  picture?: string;
  [claim: string]: unknown;
}
