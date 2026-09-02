import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { OAuthClientService } from './oauth-client.service';
import { provideOAuthConfig } from './oauth.config';
import { OAuthConfig, TokenResponse } from '../models/oauth.model';

const config: OAuthConfig = {
  issuer: 'http://localhost:5000',
  authorizeEndpoint: 'http://localhost:5000/authorize',
  tokenEndpoint: 'http://localhost:5000/oauth/token',
  endSessionEndpoint: 'http://localhost:5000/logout',
  clientId: 'client_test',
  redirectUri: 'http://localhost:4200/callback',
  postLogoutRedirectUri: 'http://localhost:4200/logout',
  audience: 'https://resource-server.com',
  scope: 'openid profile email',
  connection: 'Username-Password-Authentication',
  codeChallengeEncoding: 'hex',
  withCredentials: true,
};

/** Matches the digest of `hashlib.sha256(verifier).hexdigest()` on the server. */
const HEX_DIGEST = /^[0-9a-f]{64}$/;

function makeIdToken(claims: Record<string, unknown>): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'RS256' })}.${encode(claims)}.signature`;
}

describe('OAuthClientService', () => {
  let service: OAuthClientService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideOAuthConfig(config)],
    });

    service = TestBed.inject(OAuthClientService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('builds an authorize URL carrying every parameter the server requires', async () => {
    const { url, state } = await service.createAuthorizationRequest();
    const params = new URL(url).searchParams;

    expect(url.startsWith('http://localhost:5000/authorize?')).toBe(true);
    expect(params.get('response_type')).toBe('code');
    expect(params.get('client_id')).toBe('client_test');
    expect(params.get('redirect_uri')).toBe('http://localhost:4200/callback');
    expect(params.get('scope')).toBe('openid profile email');
    expect(params.get('audience')).toBe('https://resource-server.com');
    expect(params.get('connection')).toBe('Username-Password-Authentication');
    expect(params.get('code_challenge_method')).toBe('S256');
    expect(params.get('state')).toBe(state);
    expect(params.get('code_challenge')).toMatch(HEX_DIGEST);
  });

  it('applies per-request overrides without mutating the configured defaults', async () => {
    const { url } = await service.createAuthorizationRequest({
      connection: 'google-oauth2',
      screenHint: 'signup',
      prompt: 'login',
    });
    const params = new URL(url).searchParams;

    expect(params.get('connection')).toBe('google-oauth2');
    expect(params.get('screen_hint')).toBe('signup');
    expect(params.get('prompt')).toBe('login');

    const { url: next } = await service.createAuthorizationRequest();
    expect(new URL(next).searchParams.get('connection')).toBe('Username-Password-Authentication');
  });

  it('issues a distinct state and challenge per authorization request', async () => {
    const first = await service.createAuthorizationRequest();
    const second = await service.createAuthorizationRequest();

    expect(first.state).not.toBe(second.state);
    expect(new URL(first.url).searchParams.get('code_challenge')).not.toBe(
      new URL(second.url).searchParams.get('code_challenge'),
    );
  });

  it('exchanges the code as JSON and stores the resulting tokens', async () => {
    const { state } = await service.createAuthorizationRequest({ returnTo: '/dashboard' });
    const tokens: TokenResponse = {
      access_token: 'access-token',
      token_type: 'Bearer',
      expires_in: 3600,
      id_token: makeIdToken({ sub: 'cp1|abc', email: 'dev@example.com', name: 'Dev' }),
      refresh_token: 'refresh-token',
    };

    let result: { returnTo: string } | undefined;
    service.exchangeCode('auth-code', state).subscribe((value) => (result = value));

    const request = httpMock.expectOne('http://localhost:5000/oauth/token');
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({
      grant_type: 'authorization_code',
      client_id: 'client_test',
      audience: 'https://resource-server.com',
      redirect_uri: 'http://localhost:4200/callback',
      code: 'auth-code',
      code_verifier: expect.any(String),
    });
    request.flush(tokens);

    expect(result?.returnTo).toBe('/dashboard');
    expect(service.accessToken).toBe('access-token');
    expect(service.idTokenClaims?.sub).toBe('cp1|abc');
    expect(service.idTokenClaims?.email).toBe('dev@example.com');
  });

  it('sends the code_verifier matching the challenge it advertised', async () => {
    const { url, state } = await service.createAuthorizationRequest();
    const challenge = new URL(url).searchParams.get('code_challenge');

    service.exchangeCode('auth-code', state).subscribe({ error: () => undefined });

    const request = httpMock.expectOne('http://localhost:5000/oauth/token');
    const verifier = (request.request.body as { code_verifier: string }).code_verifier;
    request.flush({ access_token: 'a', token_type: 'Bearer', expires_in: 3600 });

    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    expect(hex).toBe(challenge);
  });

  it('refuses an unrecognised state instead of exchanging the code', () => {
    let error: Error | undefined;
    service.exchangeCode('auth-code', 'never-issued').subscribe({ error: (e: Error) => (error = e) });

    expect(error).toBeDefined();
    httpMock.expectNone('http://localhost:5000/oauth/token');
  });

  it('refuses to replay a state that was already redeemed', async () => {
    const { state } = await service.createAuthorizationRequest();

    service.exchangeCode('auth-code', state).subscribe({ error: () => undefined });
    httpMock.expectOne('http://localhost:5000/oauth/token').flush({
      access_token: 'a',
      token_type: 'Bearer',
      expires_in: 3600,
    });

    let error: Error | undefined;
    service.exchangeCode('auth-code', state).subscribe({ error: (e: Error) => (error = e) });

    expect(error).toBeDefined();
    httpMock.expectNone('http://localhost:5000/oauth/token');
  });

  it('surfaces the server error_description on a failed exchange', async () => {
    const { state } = await service.createAuthorizationRequest();

    let error: Error | undefined;
    service.exchangeCode('auth-code', state).subscribe({ error: (e: Error) => (error = e) });

    httpMock.expectOne('http://localhost:5000/oauth/token').flush(
      { error: 'invalid_request', error_description: 'failed to identify correct code challenge' },
      { status: 400, statusText: 'Bad Request' },
    );

    expect(error?.message).toBe('failed to identify correct code challenge');
  });

  it('builds a logout URL with the id_token hint, and none without one', async () => {
    expect(service.buildLogoutUrl()).toBeNull();

    const { state } = await service.createAuthorizationRequest();
    const idToken = makeIdToken({ sub: 'cp1|abc' });
    service.exchangeCode('auth-code', state).subscribe();
    httpMock.expectOne('http://localhost:5000/oauth/token').flush({
      access_token: 'a',
      token_type: 'Bearer',
      expires_in: 3600,
      id_token: idToken,
    });

    const params = new URL(service.buildLogoutUrl()!).searchParams;
    expect(params.get('client_id')).toBe('client_test');
    expect(params.get('post_logout_redirect_uri')).toBe('http://localhost:4200/logout');
    expect(params.get('id_token_hint')).toBe(idToken);

    service.clearTokens();
    expect(service.buildLogoutUrl()).toBeNull();
    expect(service.accessToken).toBeNull();
  });

  it('rotates the stored token set on refresh', async () => {
    const { state } = await service.createAuthorizationRequest();
    service.exchangeCode('auth-code', state).subscribe();
    httpMock.expectOne('http://localhost:5000/oauth/token').flush({
      access_token: 'first',
      token_type: 'Bearer',
      expires_in: 3600,
      refresh_token: 'refresh-one',
    });

    service.refresh().subscribe();
    const request = httpMock.expectOne('http://localhost:5000/oauth/token');
    expect(request.request.body).toEqual({
      grant_type: 'refresh_token',
      client_id: 'client_test',
      audience: 'https://resource-server.com',
      refresh_token: 'refresh-one',
    });
    request.flush({
      access_token: 'second',
      token_type: 'Bearer',
      expires_in: 3600,
      refresh_token: 'refresh-two',
    });

    expect(service.accessToken).toBe('second');
    expect(service.tokens?.refresh_token).toBe('refresh-two');
  });
});
