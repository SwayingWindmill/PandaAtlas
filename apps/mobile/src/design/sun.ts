export interface Spot {
  lat: number;
  lng: number;
}

/** Where most pandas in human care live: the light when no one home is meant. */
export const CHENGDU: Spot = { lat: 30.7, lng: 104 };

const RAD = Math.PI / 180;
const sin = (degrees: number) => Math.sin(degrees * RAD);
const cos = (degrees: number) => Math.cos(degrees * RAD);

/** The sun's height above the horizon in degrees: low-precision formula of the Astronomical Almanac, good to about half a degree. */
export function sunHeight(ms: number, { lat, lng }: Spot): number {
  const days = ms / 86_400_000 - 10957.5;
  const anomaly = 357.529 + 0.98560028 * days;
  const longitude = 280.459 + 0.98564736 * days + 1.915 * sin(anomaly) + 0.02 * sin(2 * anomaly);
  const ascension = Math.atan2(cos(23.439) * sin(longitude), cos(longitude)) / RAD;
  const declination = Math.asin(sin(23.439) * sin(longitude)) / RAD;
  const hour = 280.46062 + 360.98564737 * days + lng - ascension;
  return Math.asin(sin(lat) * sin(declination) + cos(lat) * cos(declination) * cos(hour)) / RAD;
}

/** Dark enough outside for the lamps to be on. */
export const isNight = (ms: number, spot: Spot) => sunHeight(ms, spot) < -4;
