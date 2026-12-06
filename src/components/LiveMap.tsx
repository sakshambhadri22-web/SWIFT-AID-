import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Hospital } from '../types';

interface MapProps {
  patientLat: number;
  patientLng: number;
  driverLat?: number | null;
  driverLng?: number | null;
  hospital?: Hospital | null;
  height?: number;
  /** If true, the driver marker is the "self" marker (used in driver panel). */
  selfIsDriver?: boolean;
}

export default function LiveMap({ patientLat, patientLng, driverLat, driverLng, hospital, height = 240, selfIsDriver = false }: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const patientMarkerRef = useRef<L.Marker | null>(null);
  const driverMarkerRef = useRef<L.Marker | null>(null);
  const hospitalMarkerRef = useRef<L.Marker | null>(null);
  const routeRef = useRef<L.Polyline | null>(null);

  // --- Init map (runs once) ---
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: false,
      zoomSnap: 0.5,
    }).setView([patientLat, patientLng], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
    mapRef.current = map;

    // Patient pulsing dot
    patientMarkerRef.current = L.marker([patientLat, patientLng], { icon: pulseIcon('#FF1F3D', 'P') }).addTo(map);

    // Hospital marker
    if (hospital) {
      hospitalMarkerRef.current = L.marker([hospital.latitude, hospital.longitude], { icon: hospitalIcon() }).addTo(map);
    }

    // Driver pulsing dot
    if (driverLat && driverLng) {
      driverMarkerRef.current = L.marker([driverLat, driverLng], { icon: pulseIcon('#00E5A0', 'D') }).addTo(map);
    }

    // Route: driver → patient → hospital
    rebuildRoute();
    fitAll();

    setTimeout(() => map.invalidateSize(), 120);

    return () => {
      map.remove();
      mapRef.current = null;
      patientMarkerRef.current = null;
      driverMarkerRef.current = null;
      hospitalMarkerRef.current = null;
      routeRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientLat, patientLng, hospital?.id]);

  // --- Driver location updates: move marker, redraw route, smooth recenter ---
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (driverLat && driverLng) {
      if (driverMarkerRef.current) {
        driverMarkerRef.current.setLatLng([driverLat, driverLng]);
      } else {
        driverMarkerRef.current = L.marker([driverLat, driverLng], { icon: pulseIcon('#00E5A0', 'D') }).addTo(map);
      }
    }

    rebuildRoute();

    // Smooth animated recenter to show all points
    if (driverLat && driverLng) {
      const points: L.LatLngExpression[] = [[patientLat, patientLng], [driverLat, driverLng]];
      if (hospital) points.push([hospital.latitude, hospital.longitude]);
      const bounds = L.latLngBounds(points as L.LatLngTuple[]);
      map.flyToBounds(bounds.pad(0.25), { duration: 0.8, maxZoom: 15 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driverLat, driverLng]);

  function rebuildRoute() {
    const map = mapRef.current;
    if (!map) return;
    const pts: L.LatLngTuple[] = [];
    if (driverLat && driverLng) pts.push([driverLat, driverLng]);
    pts.push([patientLat, patientLng]);
    if (hospital) pts.push([hospital.latitude, hospital.longitude]);

    if (pts.length < 2) return;
    if (routeRef.current) {
      routeRef.current.setLatLngs(pts);
    } else {
      routeRef.current = L.polyline(pts, {
        color: '#00E5A0',
        weight: 3,
        opacity: 0.8,
        dashArray: '10, 6',
        className: 'dash-anim',
      }).addTo(map);
    }
  }

  function fitAll() {
    const map = mapRef.current;
    if (!map) return;
    const points: L.LatLngTuple[] = [[patientLat, patientLng]];
    if (driverLat && driverLng) points.push([driverLat, driverLng]);
    if (hospital) points.push([hospital.latitude, hospital.longitude]);
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds.pad(0.25), { maxZoom: 15 });
  }

  return <div ref={containerRef} style={{ height, border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 4px 24px rgba(0,0,0,0.4)' }} className="w-full rounded-lg overflow-hidden" />;
}

/** Pulsing dot marker with expanding ring animation */
function pulseIcon(color: string, label: string): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `
      <div class="map-pulse-marker" style="--pulse:${color}">
        <div class="map-pulse-ring"></div>
        <div class="map-pulse-ring" style="animation-delay:0.6s"></div>
        <div class="map-pulse-core">${label}</div>
      </div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

/** Static hospital marker with cross/plus icon */
function hospitalIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `
      <div style="background:#0EA5E9;width:20px;height:20px;border-radius:5px;border:2px solid rgba(255,255,255,0.8);box-shadow:0 0 16px rgba(14,165,233,0.6);display:flex;align-items:center;justify-content:center;">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
      </div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}
