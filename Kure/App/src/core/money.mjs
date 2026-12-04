export function cents(value) {
  if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Importo non valido');
  let s = String(value ?? '').trim().replace(/\s|€/g, '');
  if (!s) throw new Error('Importo obbligatorio');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(s)) throw new Error('Formato importo non valido');
  const neg = s[0] === '-';
  if (neg) s = s.slice(1);
  const [whole, fraction=''] = s.split('.');
  const n = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (n > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Importo eccessivo');
  return Number(neg ? -n : n);
}
export const euro = n => (n / 100).toLocaleString('it-IT', {style:'currency',currency:'EUR'});
export function dateOrThrow(value, nullable=false) {
  if ((value === null || value === undefined || value === '') && nullable) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      new Date(value + 'T00:00:00Z').toISOString().slice(0,10) !== value) throw new Error('Data non valida (AAAA-MM-GG)');
  return value;
}
export function percent(n, min=0, max=100) {
  const v = Number(n);
  if (!Number.isFinite(v) || v < min || v > max) throw new Error('Percentuale non valida');
  return v;
}
export function text(value, max=180, required=true) {
  const v = String(value ?? '').trim();
  if ((required && !v) || v.length > max) throw new Error('Testo obbligatorio o troppo lungo');
  return v;
}
