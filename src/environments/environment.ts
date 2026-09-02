import { OAuthConfig } from '../app/models/oauth.model';

/**
 * Points the dashboard at the CheckPointOne authorization server.
 *
 * `clientId` is public by design — a browser app is a public client and holds no secret; PKCE is
 * what protects the authorization code. `redirectUri` and `postLogoutRedirectUri` must match the
 * `redirect_uris` and `logout_uris` registered for this client on the server exactly, character
 * for character, or it rejects the request before issuing a code.
 *
 * The defaults below match the demo application seeded by the server (see its `seed.py`), so the
 * dashboard works against a freshly started `docker compose up` with no extra setup.
 */
const AUTH_SERVER_ORIGIN = 'http://localhost:5000';
const DASHBOARD_ORIGIN = 'http://localhost:4200';

export const oauthConfig: OAuthConfig = {
  issuer: AUTH_SERVER_ORIGIN,
  authorizeEndpoint: `${AUTH_SERVER_ORIGIN}/authorize`,
  tokenEndpoint: `${AUTH_SERVER_ORIGIN}/oauth/token`,
  endSessionEndpoint: `${AUTH_SERVER_ORIGIN}/logout`,

  clientId: 'client_sdlkfj234kdjf2l34',
  redirectUri: `${DASHBOARD_ORIGIN}/callback`,
  postLogoutRedirectUri: `${DASHBOARD_ORIGIN}/logout`,
  audience: 'https://resource-server.com',

  /**
   * `openid` is required for an id_token, which is how the dashboard learns who signed in.
   * Any non-OIDC scope must be among the permissions registered for this client or the server
   * rejects the authorization request — `offline_access` is the only one the seeded client has.
   */
  scope: 'openid profile email offline_access',

  /** CheckPointOne's own identity provider. `google-oauth2` and `github` are also supported. */
  connection: 'Username-Password-Authentication',

  /**
   * The server compares the challenge against a hex SHA-256 digest, where RFC 7636 specifies
   * base64url. Both go on the wire as `S256`; sending base64url here fails the exchange.
   */
  codeChallengeEncoding: 'hex',

  /** Lets the server correlate its session cookie with the token exchange. */
  withCredentials: true,
};

export const environment = {
  production: false,
  oauth: oauthConfig,
};
