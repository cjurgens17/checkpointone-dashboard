# DeveloperDashboard

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.2.13.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Authentication

Sign-in is delegated to the **CheckPointOne authorization server** (Authorization Code flow with
PKCE). The dashboard is a public client — it holds no client secret and needs no backend of its
own — so the only prerequisite is that the authorization server is running:

```bash
cd ../checkpointone-oauth-server && docker compose up -d   # serves on http://localhost:5000
```

Its startup seeds a client whose registered redirect and logout URIs (`http://localhost:4200/callback`
and `http://localhost:4200/logout`) match this app's defaults, so no further setup is needed. Those
defaults, along with the client ID, scopes and audience, live in `src/environments/environment.ts`
and are injected through the `OAUTH_CONFIG` token — point them at a different authorization server
by editing that file alone.

Note that the sibling demo client also serves on port 4200; run one or the other, not both.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
