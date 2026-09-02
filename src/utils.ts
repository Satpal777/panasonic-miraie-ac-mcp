export function isValidEmail(addr: string): boolean {
  return /^[0-9a-zA-Z._]+@[0-9a-zA-Z]+\.[0-9a-zA-Z]+$/.test(addr);
}

export function toFloat(value: unknown): number {
  if (value === null || value === undefined) return -1.0;
  const parsed = typeof value === 'number' ? value : parseFloat(String(value));
  return Number.isNaN(parsed) ? -1.0 : parsed;
}

export function toRoomTemp(value: unknown): number {
  const temp = toFloat(value);
  if (temp === -1.0) return temp;
  const intPart = Math.trunc(temp);
  const fractional = Number((temp - intPart).toFixed(4));
  if (fractional !== 0 && fractional !== 0.5) {
    return Math.round(fractional * 100);
  }
  return temp;
}
