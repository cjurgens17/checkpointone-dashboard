/** The four OAuth 2.0 client types a developer can register. */
export enum ApplicationType {
  Native = 'native',
  SPA = 'spa',
  Web = 'web',
  Service = 'service',
}

/** RFC 8252 / OAuth 2.1 client classification — determines whether a secret is issued. */
export enum ClientClassification {
  Public = 'public',
  Confidential = 'confidential',
}

/** A registered OAuth 2.0 client application, as displayed in the dashboard. */
export interface Application {
  id: string;
  name: string;
  homeUrl: string;
  redirectUri: string;
  type: ApplicationType;
  classification: ClientClassification;
  clientId: string;
  /** Only present for confidential clients (Web, Service). Never re-shown after creation. */
  clientSecret?: string;
  createdAt: string;
}

/** Fields collected in Step 2 of the create-application wizard. */
export interface CreateApplicationInput {
  name: string;
  homeUrl: string;
  redirectUri: string;
  type: ApplicationType;
}
