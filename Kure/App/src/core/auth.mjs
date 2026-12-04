import { randomBytes, createHash, scryptSync, timingSafeEqual } from 'node:crypto';
const HASH_COST = 16384;
export function hashPassword(p) {
  if (typeof p !== 'string' || p.length < 12 || p.length > 256) throw new Error('Password: minimo 12 caratteri e massimo 256');
  const salt = randomBytes(16).toString('hex');
  return `scrypt:${salt}:${scryptSync(p,Buffer.from(salt,'hex'),64,{N:HASH_COST,r:8,p:1}).toString('hex')}`;
}
export function verifyPassword(p, stored) {
  try {
    const [method,salt,hash] = stored.split(':');
    if(method !== 'scrypt' || !/^[0-9a-f]{32}$/.test(salt)) return false;
    const expected = Buffer.from(hash,'hex');
    const got = scryptSync(p,Buffer.from(salt,'hex'),expected.length,{N:HASH_COST,r:8,p:1});
    return expected.length===got.length && timingSafeEqual(expected,got);
  } catch { return false; }
}
export const newToken = ()=> randomBytes(32).toString('base64url');
export const digest = s=>createHash('sha256').update(s).digest('hex');
export function getCookie(req,name) {
  const found=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='));
  return found ? found.slice(name.length+1) : null;
}
