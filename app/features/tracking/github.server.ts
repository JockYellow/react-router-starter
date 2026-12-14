const issuer = 'https://token.actions.githubusercontent.com';
const audience = 'tracking-publish';
const workflowRef = 'JockYellow/react-router-starter/.github/workflows/tracking-publish.yml@refs/heads/tracking-data';
const repositoryId = '1086899170';
const branch = 'refs/heads/tracking-data';
const decode = (value: string) => Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=')), c => c.charCodeAt(0));
const parse = (value: string) => JSON.parse(new TextDecoder().decode(decode(value)));
export async function authenticated(subject: string | null) {
  if (!subject || subject.length > 12000 || !/^Bearer [\w.-]+$/.test(subject)) return false;
  const parts = subject.slice(7).split('.');
  if (parts.length !== 3) return false;
  const [h, p, s] = parts, info = parse(h), claims = parse(p), now = Math.floor(Date.now() / 1000);
  if (claims.ref_type !== 'branch' || info.alg !== 'RS256' || typeof info.kid !== 'string' || claims.iss !== issuer || claims.aud !== audience ||
      claims.repository_id !== repositoryId || claims.ref !== branch || claims.workflow_ref !== workflowRef ||
      claims.event_name !== 'push' || !Number.isInteger(claims.exp) || !Number.isInteger(claims.iat) ||
      claims.exp <= now || claims.iat > now + 30 || claims.exp - claims.iat > 600 ||
      (claims.nbf != null && (!Number.isInteger(claims.nbf) || claims.nbf > now + 30))) return false;
  const res = await fetch(issuer + '/.well-known/jwks', { signal: AbortSignal.timeout(5000) });
  if (!res.ok) return false;
  const { keys } = await res.json() as { keys: (JsonWebKey & {kid?: string})[] };
  const jwk = keys.find(k => k.kid === info.kid && k.kty === 'RSA');
  if (!jwk) return false;
  const key = await crypto.subtle.importKey('jwk', jwk, {name:'RSASSA-PKCS1-v1_5', hash:'SHA-256'}, false, ['verify']);
  return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decode(s), new TextEncoder().encode(h + '.' + p));
}
