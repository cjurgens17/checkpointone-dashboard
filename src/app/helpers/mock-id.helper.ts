/**
 * Client-side credential generation. This is throwaway mock data — once the real
 * authorization server API is wired up, application.service.ts will stop calling these
 * and start reading credentials back from the server response instead.
 */

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateClientId(): string {
  return `client_${randomHex(12)}`;
}

export function generateClientSecret(): string {
  return `secret_${randomHex(24)}`;
}

export function generateApplicationId(): string {
  return crypto.randomUUID();
}
