/** Profile data returned by the GitHub OAuth provider (mocked for now). */
export interface GitHubProfile {
  id: string;
  login: string;
  name: string | null;
  email: string | null;
  avatarUrl: string;
}

/** The developer account within our own system, distinct from the GitHub identity used to log in. */
export interface User {
  id: string;
  email: string;
  name: string;
  company?: string;
  githubLogin: string;
  githubAvatarUrl: string;
  createdAt: string;
}

/** Fields collected during first-time sign-up completion, after GitHub auth succeeds. */
export interface SignUpDetails {
  email: string;
  name: string;
  company?: string;
}
