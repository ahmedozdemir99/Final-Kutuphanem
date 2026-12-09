// Deployment identity, not a credential. Match Firebase's verified Google email.
export const LIBRARY_OWNER_EMAIL_SHA256 = 'd3dde3a2f4c311a52fc3efeb8871afc1eb5e1ec0c53742483caf2c4074b9843e';

export async function matchesOwnerEmail(email: unknown): Promise<boolean> {
  if (typeof email !== 'string') return false;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.toLowerCase()));
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return hex === LIBRARY_OWNER_EMAIL_SHA256;
}

export async function isOwnerClaims(provider: unknown, verified: unknown, email: unknown): Promise<boolean> {
  return provider === 'google.com' && verified === true && await matchesOwnerEmail(email);
}
