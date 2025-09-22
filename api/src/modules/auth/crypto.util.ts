import crypto from 'node:crypto';

export function randB64Url(n = 32) {
  return crypto.randomBytes(n).toString('base64url');
}

export function pkceCodeVerifier(n = 64) {
  return randB64Url(n);
}

export function pkceCodeChallenge(verifier: string) {
  const hash = crypto.createHash('sha256').update(verifier).digest();
  return Buffer.from(hash).toString('base64url');
}