export type Position = { lat: number; lng: number };

const EARTH_RADIUS_M = 6_371_000;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in metres. */
export function distance(a: Position, b: Position): number {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing from a to b in degrees, clockwise from true north. */
export function bearing(a: Position, b: Position): number {
  const dLng = rad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(rad(b.lat));
  const x =
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

const directions = ["北", "北東", "東", "南東", "南", "南西", "西", "北西"];

export function formatBearing(deg: number): string {
  return `${directions[Math.round(deg / 45) % 8]} ${Math.round(deg) % 360}°`;
}

export function formatDistance(m: number): string {
  return m < 999.5 ? `${Math.round(m)}m` : `${(m / 1000).toFixed(m < 9950 ? 1 : 0)}km`;
}

/** Five decimals is about one metre, finer than a phone's GPS. */
export function formatPosition({ lat, lng }: Position): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}
