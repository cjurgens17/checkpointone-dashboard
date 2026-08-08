import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Application, CreateApplicationInput } from '../models/application.model';
import { generateApplicationId, generateClientId, generateClientSecret } from '../helpers/mock-id.helper';
import { getClientClassification, issuesClientSecret } from '../helpers/client-type.helper';

const STORAGE_KEY = 'developer-dashboard.applications';

/**
 * Owns registered-application state. The public API (applications$, list, create) is the
 * contract consumers depend on; today it's backed by localStorage, later it'll be backed by
 * HTTP calls to the auth server's management API, but callers won't need to change.
 */
@Injectable({ providedIn: 'root' })
export class ApplicationService {
  private readonly applicationsSubject = new BehaviorSubject<Application[]>(this.loadFromStorage());
  readonly applications$: Observable<Application[]> = this.applicationsSubject.asObservable();

  list(): Application[] {
    return this.applicationsSubject.value;
  }

  create(input: CreateApplicationInput): Application {
    const application: Application = {
      id: generateApplicationId(),
      name: input.name,
      homeUrl: input.homeUrl,
      redirectUri: input.redirectUri,
      type: input.type,
      classification: getClientClassification(input.type),
      clientId: generateClientId(),
      clientSecret: issuesClientSecret(input.type) ? generateClientSecret() : undefined,
      createdAt: new Date().toISOString(),
    };

    const next = [...this.applicationsSubject.value, application];
    this.applicationsSubject.next(next);
    this.persist(next);

    return application;
  }

  private persist(applications: Application[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(applications));
  }

  private loadFromStorage(): Application[] {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Application[]) : [];
  }
}
