import 'dotenv/config';
import express from 'express';
import cors from 'cors';

const {
  GITHUB_CLIENT_ID,
  GITHUB_CLIENT_SECRET,
  GITHUB_REDIRECT_URI,
  CORS_ORIGIN = 'http://localhost:4200',
  PORT = 3000,
} = process.env;

if (!GITHUB_CLIENT_ID || !GITHUB_CLIENT_SECRET || !GITHUB_REDIRECT_URI) {
  console.error(
    'Missing GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, or GITHUB_REDIRECT_URI.\n' +
      'Copy server/.env.example to server/.env and fill in your GitHub OAuth App credentials.',
  );
  process.exit(1);
}

const app = express();
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json());

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// The only job of this endpoint: hold the client_secret server-side and exchange the
// authorization code GitHub handed the SPA for an access token, then fetch the profile.
// This cannot happen in the browser — GitHub's token endpoint doesn't allow CORS requests
// from it, and the client_secret must never ship in frontend code.
app.post('/api/auth/github/callback', async (req, res) => {
  const { code } = req.body ?? {};
  if (!code) {
    return res.status(400).json({ error: 'Missing authorization code.' });
  }

  try {
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        client_id: GITHUB_CLIENT_ID,
        client_secret: GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: GITHUB_REDIRECT_URI,
      }),
    });
    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok || tokenData.error || !tokenData.access_token) {
      return res
        .status(401)
        .json({ error: tokenData.error_description || 'GitHub rejected the authorization code.' });
    }

    const accessToken = tokenData.access_token;

    const [userResponse, emailsResponse] = await Promise.all([
      fetch('https://api.github.com/user', {
        headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/vnd.github+json' },
      }),
      fetch('https://api.github.com/user/emails', {
        headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/vnd.github+json' },
      }),
    ]);

    if (!userResponse.ok) {
      return res.status(502).json({ error: 'Could not fetch GitHub profile.' });
    }

    const githubUser = await userResponse.json();
    // /user's `email` is often null unless the user made it public; /user/emails has the
    // verified primary address as long as the `user:email` scope was granted.
    const emails = emailsResponse.ok ? await emailsResponse.json() : [];
    const primaryEmail = Array.isArray(emails) ? emails.find((e) => e.primary && e.verified)?.email : undefined;

    res.json({
      accessToken,
      profile: {
        id: String(githubUser.id),
        login: githubUser.login,
        name: githubUser.name,
        email: primaryEmail ?? githubUser.email ?? null,
        avatarUrl: githubUser.avatar_url,
      },
    });
  } catch (err) {
    console.error('GitHub OAuth exchange failed:', err);
    res.status(502).json({ error: 'GitHub OAuth exchange failed.' });
  }
});

app.listen(PORT, () => {
  console.log(`GitHub OAuth proxy listening on http://localhost:${PORT}`);
});
