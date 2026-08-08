import { ApplicationType, ClientClassification } from '../models/application.model';

export interface ApplicationTypeMeta {
  type: ApplicationType;
  label: string;
  description: string;
  classification: ClientClassification;
  icon: string;
}

/**
 * Single source of truth for OAuth client-type branching. Native and SPA apps ship to a
 * device/browser the developer doesn't control, so per RFC 8252 / OAuth 2.1 they're public
 * clients that rely on PKCE and never receive a secret. Web and Service apps run in
 * environments we control, so they're confidential clients and do receive one.
 */
const APPLICATION_TYPE_META: Record<ApplicationType, ApplicationTypeMeta> = {
  [ApplicationType.Native]: {
    type: ApplicationType.Native,
    label: 'Native',
    description: 'Desktop or mobile app installed on a device you don’t control.',
    classification: ClientClassification.Public,
    icon: 'pi pi-mobile',
  },
  [ApplicationType.SPA]: {
    type: ApplicationType.SPA,
    label: 'Single-Page App',
    description: 'JavaScript app running entirely in the browser.',
    classification: ClientClassification.Public,
    icon: 'pi pi-desktop',
  },
  [ApplicationType.Web]: {
    type: ApplicationType.Web,
    label: 'Web Application',
    description: 'Server-rendered or backend-held app that can keep a secret.',
    classification: ClientClassification.Confidential,
    icon: 'pi pi-server',
  },
  [ApplicationType.Service]: {
    type: ApplicationType.Service,
    label: 'Service (Machine-to-Machine)',
    description: 'Backend service or script authenticating on its own behalf.',
    classification: ClientClassification.Confidential,
    icon: 'pi pi-cog',
  },
};

export function getApplicationTypeMeta(type: ApplicationType): ApplicationTypeMeta {
  return APPLICATION_TYPE_META[type];
}

export function listApplicationTypes(): ApplicationTypeMeta[] {
  return Object.values(APPLICATION_TYPE_META);
}

export function getClientClassification(type: ApplicationType): ClientClassification {
  return APPLICATION_TYPE_META[type].classification;
}

/** Whether this client type receives a client_secret at creation time. */
export function issuesClientSecret(type: ApplicationType): boolean {
  return getClientClassification(type) === ClientClassification.Confidential;
}
