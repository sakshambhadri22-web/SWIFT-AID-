import L from 'leaflet';
import type { LatLng } from '../routing';

const GLIDE_MS = 900;

// Animates a marker from its current position to the target over GLIDE_MS. Returns a cancel function.
export function glideMarker(marker: L.Marker, to: LatLng): () => void {
  const from = marker.getLatLng();
  const start = performance.now();
  let frame = 0;
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / GLIDE_MS);
    marker.setLatLng([from.lat + (to[0] - from.lat) * t, from.lng + (to[1] - from.lng) * t]);
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

export function patientIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `
      <div class="map-pulse-marker" style="--pulse:#FF1F3D">
        <div class="map-pulse-ring"></div>
        <div class="map-pulse-ring" style="animation-delay:0.6s"></div>
        <div class="map-pulse-core" style="font-size:7px;letter-spacing:0.5px">SOS</div>
      </div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

export function driverIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `
      <div class="driver-pin" style="width:32px;height:32px;border-radius:10px;background:#F59E0B;border:2px solid #fff;box-shadow:0 0 16px rgba(245,158,11,0.7);display:flex;align-items:center;justify-content:center;transition:transform 0.25s linear;">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="#0A1020" stroke="none">
          <path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11v6h-2v-1H7v1H5z"/>
          <circle cx="7.5" cy="15" r="1.5"/><circle cx="16.5" cy="15" r="1.5"/>
        </svg>
      </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

export function hospitalIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `
      <div style="background:#10B981;width:26px;height:26px;border-radius:8px;border:2px solid #fff;box-shadow:0 0 18px rgba(16,185,129,0.7);display:flex;align-items:center;justify-content:center;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/></svg>
      </div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}
