import { InjectionToken, Provider } from '@angular/core';
import { OAuthConfig } from '../models/oauth.model';

/**
 * The authorization server the app authenticates against. Injected rather than imported so the
 * OAuth client stays provider-agnostic — tests and alternative deployments supply their own.
 */
export const OAUTH_CONFIG = new InjectionToken<OAuthConfig>('OAUTH_CONFIG');

/** Registers an authorization server for the app. Call once, from `appConfig`. */
export function provideOAuthConfig(config: OAuthConfig): Provider {
  return { provide: OAUTH_CONFIG, useValue: config };
}
