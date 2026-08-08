# CLAUDE.md

Guidelines for building the **Developer Dashboard** — a client application for developers
to sign up, authenticate, and register OAuth 2.0 client applications against our
authorization server.

---

## 1. Product Overview

This is a **dashboard/console application**, not the authorization server itself. It is the
UI developers use to:

1. Sign up / log in
2. Register new OAuth 2.0 client applications ("apps")
3. View and manage the credentials issued for those apps (`client_id`, and `client_secret`
   where applicable)

It does **not** implement OAuth grant flows itself (no token issuance, no PKCE validation,
no `/authorize` or `/token` endpoints). It is a management console that talks to the
authorization server's admin/management API (to be wired up later — see §6).

---

## 2. Authentication (Sign Up / Log In)

- Sign-up is intentionally minimal. Required fields: **email**, **name**.
  Optional field: **company**.
- Authentication is handled via **real GitHub OAuth** (Authorization Code flow, log in with
  GitHub). This is the *only* auth method to support at this stage — do not build a
  password-based flow.
- The code-for-token exchange cannot happen in the browser (GitHub's token endpoint blocks
  CORS, and the exchange needs the OAuth App's client_secret, which must never ship in
  frontend code). A minimal proxy in `server/` holds the secret and performs the exchange —
  see §6.
- After GitHub auth completes, if it's a first-time user, prompt for the minimal sign-up
  fields above (email/name are pre-filled from the GitHub profile returned by the proxy,
  company is always optional and always asked).
- Treat the authenticated user as a **client** of our own future OAuth server — but do not
  conflate this login mechanism with the app-registration feature. Signing in with GitHub
  is unrelated to the client types (native/SPA/web/M2M) developers will register below.

---

## 3. Core Flow: Registering an Application

### Step 1 — Choose application type
User clicks **"Create Application"** and selects one of:

| Type | Client classification | Credentials issued |
|---|---|---|
| Native | Public client | `client_id` only |
| SPA | Public client | `client_id` only |
| Web application | Confidential client | `client_id` + `client_secret` |
| Service (Machine-to-Machine) | Confidential client | `client_id` + `client_secret` |

Rationale (do not change without discussion): Native and SPA clients cannot securely store
a secret (code ships to a device/browser the user controls), so per RFC 8252 and OAuth 2.1
guidance they are treated as **public clients** and rely on PKCE at the auth-server level —
no secret is ever issued. Web apps (server-rendered/backend-held) and M2M services run in
environments we control, so they are **confidential clients** and receive a secret.

### Step 2 — Application details form
Regardless of type, collect:
- **Application name** (required)
- **Home URL** (required)
- **Redirect URI / callback URL** (required) — this is the callback the auth server will
  redirect to after authorization; validate it's a well-formed URL (https in production).

### Step 3 — Create & display
On submit, create the application record and immediately display the result to the user:
- Always show `client_id`.
- For Web application / Service types, show `client_secret` **once**, with a clear "copy
  now, this won't be shown again" warning pattern (even though today it's just client-side
  mock storage — build the UI as if this were a real one-time secret reveal, since that's
  how it will behave once the real API is wired up).

---

## 4. Tech Stack

- **Angular** — latest stable version
- **Tailwind CSS** — utility-first styling
- **PrimeNG** — component library (use PrimeNG components for tables, dialogs, steppers,
  forms, buttons, toasts, etc. rather than hand-rolling UI primitives)
- **RxJS** — used for state management (no NgRx/Akita at this stage — keep state in
  services using `BehaviorSubject`/`Subject` + observables, exposed as read-only
  `Observable` streams to components)

---

## 5. Project Structure

Organize by concern, not by feature-per-folder soup. Target structure:

```
src/app/
├── components/           # Presentational / feature UI components
│   ├── auth/             # Login, GitHub callback (github-callback.ts), sign-up completion
│   ├── dashboard/        # Landing dashboard, app list
│   └── applications/     # Create-app wizard (type select → details → result)
├── services/             # Injectable services, one responsibility each
│   ├── auth.service.ts           # Session state, GitHub OAuth redirect/callback, current user stream
│   ├── auth.guard.ts             # Route guard redirecting unauthenticated users to /login
│   ├── application.service.ts    # CRUD for registered OAuth applications
│   └── notification.service.ts   # Toast/alert wrapper around PrimeNG MessageService
├── helpers/               # Pure functions, no Angular DI
│   ├── client-type.helper.ts     # Maps app type -> confidential/public + credential rules
│   ├── validators.ts              # Custom form validators (URL format, redirect URI, etc.)
│   └── mock-id.helper.ts          # Generates fake client_id/client_secret client-side
├── models/                # TypeScript interfaces/types
│   ├── user.model.ts
│   └── application.model.ts
└── app.routes.ts
```

**Conventions:**
- Services own state; components subscribe, never mutate service state directly.
- Every service exposes state as `Observable<T>` (e.g. `applications$`), backed by a
  private `BehaviorSubject`.
- Keep client-type logic (public vs. confidential, which credentials to show) centralized
  in `helpers/client-type.helper.ts` — do not duplicate that branching logic in components.
- Standalone Angular components preferred over NgModules, consistent with current Angular
  conventions.

---

## 6. Data Storage (current phase)

- **No application/business-logic backend yet.** Store all user and application data
  **client-side** for now (in-memory via RxJS state, optionally persisted to `localStorage`
  so a page refresh doesn't wipe demo data — but do not treat this as secure storage; it's
  throwaway/dev scaffolding).
- Structure services so the storage layer is swappable: `application.service.ts` should
  expose the same public API (`create()`, `list()`, `applications$`) regardless of whether
  the implementation underneath is local mock data or a real HTTP client hitting our API.
  When the real API/database is ready, only the internals of the service should need to
  change — components and other consumers should not.
- **Exception: the GitHub OAuth token exchange.** `server/` is a minimal Express proxy whose
  only job is holding the GitHub OAuth App's `client_secret` and exchanging an authorization
  code for an access token + profile, since that step cannot happen in browser JS. It is not
  a general application backend — it has no database and no knowledge of registered apps.
  Run it alongside `ng serve`; see the README for setup (you'll need your own GitHub OAuth
  App Client ID/Secret in `server/.env`, copied from `server/.env.example`).
- The GitHub access token returned by the proxy is stored in `localStorage` (same
  throwaway-storage caveat as above) and isn't currently sent anywhere else — it exists so a
  later feature could call the GitHub API on the user's behalf if needed.

---

## 7. Out of Scope (for this phase)

- Actual OAuth 2.0 grant flows (authorization code, PKCE, client credentials) — this app
  only *registers* clients, it doesn't issue tokens.
- Editing/rotating/revoking credentials — starter app is create + view only.
- Multi-user org/team management — single developer per account for now.
