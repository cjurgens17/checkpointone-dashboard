/**
 * The identity asserted by the CheckPointOne authorization server, read from the id_token.
 * Distinct from `User`, which is this dashboard's own account record for that identity.
 */
export interface AuthenticatedIdentity {
  /** The `sub` claim — stable, unique per user at the authorization server. */
  sub: string;
  email: string | null;
  name: string | null;
  pictureUrl: string | null;
}

/** The developer account within our own system, keyed to the authorization server's `sub`. */
export interface User {
  id: string;
  email: string;
  name: string;
  company?: string;
  /** The `sub` of the authorization-server identity this account belongs to. */
  sub: string;
  pictureUrl?: string;
  createdAt: string;
}

/** Fields collected during first-time sign-up completion, after authentication succeeds. */
export interface SignUpDetails {
  email: string;
  name: string;
  company?: string;
}
