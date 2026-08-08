/**
 * Fill in GITHUB_CLIENT_ID with your GitHub OAuth App's Client ID (create one at
 * https://github.com/settings/developers). This value is public — it's meant to be embedded
 * in frontend code — the Client Secret lives only in server/.env, never here.
 *
 * The Authorization callback URL on the GitHub OAuth App must exactly match
 * GITHUB_REDIRECT_URI below, and match server/.env's GITHUB_REDIRECT_URI.
 */
export const environment = {
  githubClientId: 'Ov23liYuPCicIPnc03gu',
  githubRedirectUri: 'http://localhost:4200/auth/github/callback',
  authApiBaseUrl: 'http://localhost:3000',
};
