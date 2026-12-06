import { haversine } from './lib';

export type LatLng = [number, number];

export interface RoadLeg {
  points: LatLng[];
  approximate: boolean;
}

export const REROUTE_THRESHOLD_M = 25;
export const ARRIVAL_RADIUS_M = 30;

export function isBeyondThreshold(a: LatLng, b: LatLng, thresholdM: number): boolean {
  return haversine(a[0], a[1], b[0], b[1]) * 1000 >= thresholdM;
}

export async function fetchRoadLeg(from: LatLng, to: LatLng, signal: AbortSignal): Promise<RoadLeg> {
  const url = `https://router.project-osrm.org/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson`;
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`Routing failed with status ${res.status}`);
    const data = await res.json();
    const coords = data?.routes?.[0]?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) throw new Error('No road route returned');
    return { points: coords.map(([lng, lat]: [number, number]) => [lat, lng] as LatLng), approximate: false };
  } catch (err) {
    if (signal.aborted) throw err;
    return { points: [from, to], approximate: true };
  }
}
