import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Validates that a control's value is a well-formed absolute URL. Pass `requireHttps: true`
 * to additionally reject plain `http://` — intended for production once a real auth server
 * is wired up; left off by default since local/demo redirect URIs are typically http.
 */
export function urlValidator(options: { requireHttps?: boolean } = {}): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value: string = control.value;
    if (!value) {
      return null;
    }

    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      return { invalidUrl: true };
    }

    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { invalidUrl: true };
    }

    if (options.requireHttps && parsed.protocol !== 'https:') {
      return { httpsRequired: true };
    }

    return null;
  };
}
