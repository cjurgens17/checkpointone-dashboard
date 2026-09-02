/**
 * PKCE (RFC 7636) and JWT primitives. Pure functions, no Angular DI — the OAuth client service
 * supplies the policy (which encoding, how long), this file only does the crypto and encoding.
 */
import { CodeChallengeEncoding, IdTokenClaims } from '../models/oauth.model';

/** RFC 7636 §4.1 unreserved character set for the code verifier. */
const VERIFIER_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';

/** RFC 7636 §4.1 allows 43–128 characters; 64 sits comfortably inside that range. */
const VERIFIER_LENGTH = 64;

/** Draws `length` characters from `alphabet` using the CSPRNG, without modulo bias. */
function randomString(length: number, alphabet: string): string {
  // Reject values in the final, partial block of the byte range so every character is equally likely.
  const limit = 256 - (256 % alphabet.length);
  let result = '';

  while (result.length < length) {
    const bytes = crypto.getRandomValues(new Uint8Array(length));
    for (const byte of bytes) {
      if (byte < limit) {
        result += alphabet[byte % alphabet.length];
        if (result.length === length) break;
      }
    }
  }

  return result;
}

function toHex(digest: ArrayBuffer): string {
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function toBase64Url(digest: ArrayBuffer): string {
  const binary = String.fromCharCode(...new Uint8Array(digest));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Generates a fresh PKCE code verifier. Keep it secret until the token exchange. */
export function generateCodeVerifier(): string {
  return randomString(VERIFIER_LENGTH, VERIFIER_ALPHABET);
}

/** Generates an opaque `state` value for CSRF protection on the authorization request. */
export function generateState(): string {
  return randomString(32, VERIFIER_ALPHABET);
}

/**
 * Derives the `code_challenge` from a verifier.
 *
 * Both encodings are sent as `code_challenge_method=S256`; they differ only in how the SHA-256
 * digest is rendered. Which one to use is a property of the authorization server — see
 * `CodeChallengeEncoding`.
 */
export async function createCodeChallenge(
  codeVerifier: string,
  encoding: CodeChallengeEncoding,
): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier));
  return encoding === 'hex' ? toHex(digest) : toBase64Url(digest);
}

/**
 * Decodes a JWT payload without verifying its signature.
 *
 * The signature is the authorization server's business: this token arrived over TLS directly
 * from the token endpoint, and the browser only reads it to render the profile. Never trust
 * these claims for an authorization decision on a resource server.
 */
export function decodeJwtClaims(token: string): IdTokenClaims | null {
  const payload = token.split('.')[1];
  if (!payload) return null;

  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = new TextDecoder().decode(
      Uint8Array.from(atob(padded), (char) => char.charCodeAt(0)),
    );
    return JSON.parse(json) as IdTokenClaims;
  } catch {
    return null;
  }
}
