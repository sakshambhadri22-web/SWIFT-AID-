import { haversine } from './lib';
import type { LatLng } from './routing';

export const DEFAULT_PATIENT: LatLng = [30.3165, 78.0322];
export const DEFAULT_DRIVER: LatLng = [30.33, 78.045];

const COLOCATED_THRESHOLD_M = 50;

// Falls back to the default driver point when no live fix exists or when the live fix sits on the patient.
export function resolveDriverPosition(live: LatLng | null, patient: LatLng | null): LatLng {
  if (!live) return DEFAULT_DRIVER;
  if (patient && haversine(live[0], live[1], patient[0], patient[1]) * 1000 < COLOCATED_THRESHOLD_M) {
    return DEFAULT_DRIVER;
  }
  return live;
}
