import { useEffect, useRef, useState, useCallback } from 'react';
import type { MutableRefObject } from 'react';
import L from 'leaflet';
import localforage from 'localforage';
import type { Hospital } from '../types';
import { ARRIVAL_RADIUS_M, REROUTE_THRESHOLD_M, fetchRoadLeg, isBeyondThreshold } from '../routing';
import type { LatLng, RoadLeg } from '../routing';
import { calcEta, haversine } from '../lib';
import { driverIcon, glideMarker, hospitalIcon, patientIcon } from './mapMarkers';

export type MapMode = 'online' | 'offline-cached' | 'offline-no-tiles' | 'checking';

interface SmartMapProps {
  patientLat: number;
  patientLng: number;
  driverLat?: number | null;
  driverLng?: number | null;
  hospital?: Hospital | null;
  height?: number;
  isTracking?: boolean;
  driverHeading?: number | null;
}

const tileStore = localforage.createInstance({ name: 'swiftaid', storeName: 'map-tiles' });

const ROUTE_COLOR = '#0EA5E9';
type TripStage = 'to-patient' | 'to-hospital' | 'arrived';
type Trip = { stage: TripStage; etaMin: number; km: number };

const STAGE_LABEL: Record<TripStage, string> = {
  'to-patient': 'Driver to patient',
  'to-hospital': 'En route to hospital',
  arrived: 'Arrived',
};

function isCoord(v: number | null | undefined): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function deriveTrip(driver: LatLng | null, patient: LatLng, hospital: LatLng | null, reachedPatient: boolean): Trip | null {
  if (!driver) return null;
  if (!reachedPatient) {
    const km = haversine(driver[0], driver[1], patient[0], patient[1]);
    return { stage: 'to-patient', km, etaMin: calcEta(km) };
  }
  if (!hospital) return { stage: 'arrived', km: 0, etaMin: 0 };
  const km = haversine(driver[0], driver[1], hospital[0], hospital[1]);
  if (km * 1000 <= ARRIVAL_RADIUS_M) return { stage: 'arrived', km: 0, etaMin: 0 };
  return { stage: 'to-hospital', km, etaMin: calcEta(km) };
}

function syncMarker(
  map: L.Map,
  ref: MutableRefObject<L.Marker | null>,
  pos: LatLng | null,
  makeIcon: () => L.DivIcon,
) {
  if (!pos) {
    ref.current?.remove();
    ref.current = null;
    return;
  }
  if (ref.current) ref.current.setLatLng(pos);
  else ref.current = L.marker(pos, { icon: makeIcon() }).addTo(map);
}

export default function SmartMap({
  patientLat,
  patientLng,
  driverLat,
  driverLng,
  hospital,
  height = 220,
  isTracking = false,
  driverHeading = null,
}: SmartMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const patientMarkerRef = useRef<L.Marker | null>(null);
  const driverMarkerRef = useRef<L.Marker | null>(null);
  const hospitalMarkerRef = useRef<L.Marker | null>(null);
  const routeLayersRef = useRef<L.Polyline[]>([]);
  const routeAbortRef = useRef<AbortController | null>(null);
  const routeOriginRef = useRef<LatLng | null>(null);
  const routeKeyRef = useRef<string | null>(null);
  const glideCancelRef = useRef<(() => void) | null>(null);

  const hospitalLat = hospital?.latitude ?? null;
  const hospitalLng = hospital?.longitude ?? null;

  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [mapMode, setMapMode] = useState<MapMode>('checking');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  const [tilesAvailable, setTilesAvailable] = useState(false);
  const [followMe, setFollowMe] = useState(true);
  const [reachedPatient, setReachedPatient] = useState(false);

  // ── Network detection: event listeners + 5-second poll ──
  useEffect(() => {
    const goOnline = () => { setIsOnline(true); };
    const goOffline = () => { setIsOnline(false); };

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);

    const interval = setInterval(async () => {
      try {
        await fetch('https://tile.openstreetmap.org/favicon.ico', { cache: 'no-store', mode: 'no-cors' });
        setIsOnline(true);
      } catch {
        setIsOnline(false);
      }
    }, 5000);

    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      clearInterval(interval);
    };
  }, []);

  // ── Initialize map once; keep it sized to its container (tab switches, layout changes) ──
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: false,
      zoomSnap: 0.5,
    }).setView([patientLat, patientLng], 14);
    mapRef.current = map;
    map.on('dragstart', () => setFollowMe(false));

    const resizeObserver = new ResizeObserver(() => map.invalidateSize());
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      routeAbortRef.current?.abort();
      glideCancelRef.current?.();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      patientMarkerRef.current = null;
      driverMarkerRef.current = null;
      hospitalMarkerRef.current = null;
      routeLayersRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Patient and hospital pins ──
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    syncMarker(map, patientMarkerRef, [patientLat, patientLng], patientIcon);
    const hospitalPos: LatLng | null = isCoord(hospitalLat) && isCoord(hospitalLng) ? [hospitalLat, hospitalLng] : null;
    syncMarker(map, hospitalMarkerRef, hospitalPos, hospitalIcon);
  }, [patientLat, patientLng, hospitalLat, hospitalLng]);

  // ── Switch tile layer when online/offline changes ──
  useEffect(() => {
    if (!mapRef.current) return;
    if (isOnline) {
      addOnlineTiles();
    } else {
      void checkOfflineTiles();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  // ── Driver marker: glides to each live GPS fix ──
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!isCoord(driverLat) || !isCoord(driverLng)) {
      glideCancelRef.current?.();
      syncMarker(map, driverMarkerRef, null, driverIcon);
      return;
    }
    const driverPos: LatLng = [driverLat, driverLng];
    if (!driverMarkerRef.current) {
      syncMarker(map, driverMarkerRef, driverPos, driverIcon);
    } else {
      glideCancelRef.current?.();
      glideCancelRef.current = glideMarker(driverMarkerRef.current, driverPos);
    }
  }, [driverLat, driverLng]);

  // ── Driver heading: rotates the marker pin ──
  useEffect(() => {
    const pin = driverMarkerRef.current?.getElement()?.querySelector<HTMLElement>('.driver-pin');
    if (pin && driverHeading !== null) pin.style.transform = `rotate(${driverHeading}deg)`;
  }, [driverHeading, driverLat, driverLng]);

  // ── Follow Me: keeps the map centered on the live driver position ──
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !followMe || !isCoord(driverLat) || !isCoord(driverLng)) return;
    map.panTo([driverLat, driverLng], { animate: true, duration: 0.8 });
  }, [driverLat, driverLng, followMe]);

  // ── Arrival at patient: flips the trip to the hospital leg ──
  useEffect(() => {
    if (reachedPatient || !isCoord(driverLat) || !isCoord(driverLng)) return;
    if (haversine(driverLat, driverLng, patientLat, patientLng) * 1000 <= ARRIVAL_RADIUS_M) setReachedPatient(true);
  }, [driverLat, driverLng, patientLat, patientLng, reachedPatient]);

  // ── Road route (OSRM): refetched only when the driver drifts past the threshold or the destination changes ──
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!isCoord(driverLat) || !isCoord(driverLng)) {
      routeAbortRef.current?.abort();
      routeLayersRef.current.forEach((layer) => layer.remove());
      routeLayersRef.current = [];
      routeOriginRef.current = null;
      routeKeyRef.current = null;
      return;
    }

    const driverPos: LatLng = [driverLat, driverLng];
    const patientPos: LatLng = [patientLat, patientLng];
    const hospitalPos: LatLng | null = isCoord(hospitalLat) && isCoord(hospitalLng) ? [hospitalLat, hospitalLng] : null;
    const routeKey = `${patientLat},${patientLng}|${hospitalLat},${hospitalLng}`;

    const destinationChanged = routeKeyRef.current !== routeKey;
    const origin = routeOriginRef.current;
    if (!destinationChanged && origin && !isBeyondThreshold(origin, driverPos, REROUTE_THRESHOLD_M)) return;

    routeKeyRef.current = routeKey;
    routeOriginRef.current = driverPos;
    routeAbortRef.current?.abort();
    const controller = new AbortController();
    routeAbortRef.current = controller;

    const legEnds: [LatLng, LatLng][] = hospitalPos
      ? [[driverPos, patientPos], [patientPos, hospitalPos]]
      : [[driverPos, patientPos]];

    Promise.all(legEnds.map(([from, to]) => fetchRoadLeg(from, to, controller.signal)))
      .then((legs: RoadLeg[]) => {
        if (controller.signal.aborted) return;
        routeLayersRef.current.forEach((layer) => layer.remove());
        routeLayersRef.current = legs.flatMap((leg) => [
          L.polyline(leg.points, { color: ROUTE_COLOR, weight: 12, opacity: 0.2, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(map),
          L.polyline(leg.points, { color: ROUTE_COLOR, weight: 4.5, opacity: 0.95, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(map),
        ]);
        if (destinationChanged) {
          const framePoints = hospitalPos ? [driverPos, patientPos, hospitalPos] : [driverPos, patientPos];
          map.fitBounds(L.latLngBounds(framePoints), { padding: [60, 60], maxZoom: 16 });
        }
      })
      .catch(() => { /* aborted by a newer route request */ });
  }, [driverLat, driverLng, patientLat, patientLng, hospitalLat, hospitalLng]);

  // ── Online tiles ──
  function addOnlineTiles() {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) map.removeLayer(tileLayerRef.current);

    tileLayerRef.current = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      crossOrigin: true,
    }).addTo(map);

    setMapMode('online');

    // Auto-cache tiles on move
    map.on('moveend', cacheCurrentView);
  }

  // ── Offline tiles from IndexedDB ──
  async function checkOfflineTiles() {
    const map = mapRef.current;
    if (!map) return;
    try {
      const keys = await tileStore.keys();
      const tileKeys = keys.filter((k) => k.startsWith('tile_'));
      if (tileKeys.length > 0) {
        setTilesAvailable(true);
        setMapMode('offline-cached');
        addOfflineTiles();
      } else {
        setTilesAvailable(false);
        setMapMode('offline-no-tiles');
        addFallbackMap();
      }
    } catch {
      setMapMode('offline-no-tiles');
      addFallbackMap();
    }
  }

  function addOfflineTiles() {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) map.removeLayer(tileLayerRef.current);

    const CachedTileLayer = L.TileLayer.extend({
      createTile(coords: L.Coords, done: (err: Error | null, tile: HTMLElement) => void) {
        const tile = document.createElement('img') as HTMLImageElement;
        const key = `tile_${coords.z}_${coords.x}_${coords.y}`;
        tileStore.getItem(key).then((cached: unknown) => {
          if (cached) {
            tile.src = cached as string;
          } else {
            tile.style.background = '#0E1623';
          }
          done(null, tile);
        }).catch(() => done(null, tile));
        return tile;
      },
    });

    tileLayerRef.current = new (CachedTileLayer as any)('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      crossOrigin: true,
    }).addTo(map);
  }

  function addFallbackMap() {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) map.removeLayer(tileLayerRef.current);
    // Transparent layer so map pan/zoom still works; CSS provides dark background
    tileLayerRef.current = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { opacity: 0 }).addTo(map);
    map.getContainer().style.background = '#0a1520';
  }

  // ── Cache current view tiles ──
  async function cacheCurrentView() {
    const map = mapRef.current;
    if (!map || !navigator.onLine) return;
    const bounds = map.getBounds();
    const zoom = map.getZoom();

    for (let z = Math.max(11, zoom - 1); z <= Math.min(16, zoom + 1); z++) {
      const nw = latLngToTile(bounds.getNorthWest().lat, bounds.getNorthWest().lng, z);
      const se = latLngToTile(bounds.getSouthEast().lat, bounds.getSouthEast().lng, z);
      for (let x = nw.x; x <= se.x; x++) {
        for (let y = nw.y; y <= se.y; y++) {
          const key = `tile_${z}_${x}_${y}`;
          const existing = await tileStore.getItem(key);
          if (!existing) {
            try {
              const url = `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
              const res = await fetch(url);
              const blob = await res.blob();
              const dataUrl = await blobToDataUrl(blob);
              await tileStore.setItem(key, dataUrl);
            } catch { /* skip */ }
          }
        }
      }
    }
  }

  // ── Pre-download Uttarakhand area for offline use ──
  const downloadUttarakhandMap = useCallback(async () => {
    setIsDownloading(true);
    setDownloadProgress(0);
    const areas = [
      { name: 'Dehradun', lat: 30.3165, lng: 78.0322 },
      { name: 'Rishikesh', lat: 30.1158, lng: 78.205 },
      { name: 'Haridwar', lat: 29.9457, lng: 78.1642 },
      { name: 'Mussoorie', lat: 30.4598, lng: 78.0664 },
    ];
    const tasks: { z: number; x: number; y: number }[] = [];
    for (const area of areas) {
      for (let z = 12; z <= 15; z++) {
        const t = latLngToTile(area.lat, area.lng, z);
        for (let x = t.x - 2; x <= t.x + 2; x++) {
          for (let y = t.y - 2; y <= t.y + 2; y++) {
            tasks.push({ z, x, y });
          }
        }
      }
    }
    let done = 0;
    for (const task of tasks) {
      const key = `tile_${task.z}_${task.x}_${task.y}`;
      const existing = await tileStore.getItem(key);
      if (!existing) {
        try {
          const url = `https://tile.openstreetmap.org/${task.z}/${task.x}/${task.y}.png`;
          const res = await fetch(url);
          const blob = await res.blob();
          const dataUrl = await blobToDataUrl(blob);
          await tileStore.setItem(key, dataUrl);
        } catch { /* skip */ }
      }
      done++;
      setDownloadProgress(Math.round((done / tasks.length) * 100));
    }
    setTilesAvailable(true);
    setIsDownloading(false);
    setDownloadProgress(100);
  }, []);

  const statusConfig: Record<MapMode, { color: string; text: string; bg: string }> = {
    online: { color: '#00E5A0', text: 'Online - Live Tracking', bg: 'rgba(5,10,20,0.85)' },
    'offline-cached': { color: '#F59E0B', text: 'Offline - Cached Map', bg: 'rgba(5,10,20,0.85)' },
    'offline-no-tiles': { color: '#FF1F3D', text: 'Offline - No Map Tiles', bg: 'rgba(5,10,20,0.85)' },
    checking: { color: '#8899BB', text: 'Loading map...', bg: 'rgba(5,10,20,0.85)' },
  };
  const status = statusConfig[mapMode];
  const driverPos: LatLng | null = isCoord(driverLat) && isCoord(driverLng) ? [driverLat, driverLng] : null;
  const hospitalPos: LatLng | null = isCoord(hospitalLat) && isCoord(hospitalLng) ? [hospitalLat, hospitalLng] : null;
  const trip = isTracking ? deriveTrip(driverPos, [patientLat, patientLng], hospitalPos, reachedPatient) : null;

  return (
    <div className="relative rounded-lg overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 4px 24px rgba(0,0,0,0.4), inset 0 0 0 1px rgba(255,255,255,0.05)' }}>
      {/* Status bar */}
      <div className="absolute top-2 left-2 right-2 z-[1000] flex justify-between items-start gap-1.5">
        <div
          className="rounded-lg px-2.5 py-1 font-mono font-bold backdrop-blur-md flex items-center gap-1"
          style={{ background: status.bg, border: `1px solid ${status.color}40`, color: status.color, fontSize: 9 }}
        >
          <span className="rounded-full" style={{ width: 6, height: 6, background: status.color }} />
          {status.text}
        </div>
        {isTracking && trip && (
          <div
            className="rounded-lg px-3 py-1.5 font-mono backdrop-blur-md flex flex-col items-end"
            style={{ background: 'rgba(5,10,20,0.9)', border: `1px solid ${ROUTE_COLOR}66`, boxShadow: `0 0 18px ${ROUTE_COLOR}33` }}
          >
            <span style={{ color: ROUTE_COLOR, fontSize: 9, fontWeight: 700 }}>{STAGE_LABEL[trip.stage]}</span>
            {trip.stage !== 'arrived' && (
              <span style={{ color: '#F0F6FF', fontSize: 11, fontWeight: 800 }}>
                {trip.km.toFixed(1)} km away · ETA {trip.etaMin} min (approx.)
              </span>
            )}
          </div>
        )}
      </div>

      {/* Map container */}
      <div ref={containerRef} style={{ height }} className="w-full" />

      {/* Bottom HUD */}
      <div className="absolute bottom-2 left-2 right-2 z-[1000] flex gap-1.5">
        {isOnline && (
          <button
            onClick={downloadUttarakhandMap}
            disabled={isDownloading}
            className="no-tap rounded-lg px-2.5 py-1.5 font-mono font-bold backdrop-blur-md transition-all duration-200 hover:brightness-125 disabled:opacity-50"
            style={{ background: 'rgba(5,10,20,0.88)', border: '1px solid rgba(245,158,11,0.3)', color: '#F59E0B', fontSize: 9 }}
          >
            {isDownloading
              ? `Downloading ${downloadProgress}%`
              : tilesAvailable
                ? 'Update Offline Map'
                : 'Save Offline Map'}
          </button>
        )}
        {driverPos && (
          <button
            onClick={() => setFollowMe((f) => !f)}
            className="no-tap ml-auto rounded-lg px-2.5 py-1.5 font-mono font-bold backdrop-blur-md transition-all duration-200 hover:brightness-125"
            style={{ background: 'rgba(5,10,20,0.88)', border: `1px solid ${followMe ? 'rgba(0,229,160,0.4)' : 'rgba(255,255,255,0.12)'}`, color: followMe ? '#00E5A0' : '#8899BB', fontSize: 9 }}
          >
            {followMe ? 'Follow Me: On' : 'Follow Me: Off'}
          </button>
        )}
        {mapMode === 'offline-no-tiles' && (
          <div
            className="flex-1 rounded-lg px-2.5 py-1.5 font-mono backdrop-blur-md"
            style={{ background: 'rgba(5,10,20,0.88)', border: '1px solid rgba(255,31,61,0.3)', color: '#FF1F3D', fontSize: 9 }}
          >
            No offline map cached. GPS pins still active. Connect to download tiles.
          </div>
        )}
      </div>

      {/* Offline no-tiles overlay */}
      {mapMode === 'offline-no-tiles' && (
        <div className="absolute inset-0 z-[500] flex flex-col items-center justify-center gap-2 pointer-events-none" style={{ background: '#0A1020' }}>
          <MapIcon />
          <div className="text-xs text-text-muted">No map available offline</div>
          <div className="font-mono text-teal text-center" style={{ fontSize: 10 }}>
            GPS: {patientLat.toFixed(4)}, {patientLng.toFixed(4)}
          </div>
          {isCoord(driverLat) && isCoord(driverLng) && (
            <div className="font-mono text-teal" style={{ fontSize: 10 }}>Driver GPS: Active</div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Helpers ──

function latLngToTile(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const x = Math.floor(((lng + 180) / 360) * Math.pow(2, zoom));
  const y = Math.floor(
    ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) *
      Math.pow(2, zoom),
  );
  return { x, y };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(blob);
  });
}

function MapIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#6B7A99" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 3H5a2 2 0 0 0-2 2v4m6 6v4a2 2 0 0 0 2 2h4m6-6h4a2 2 0 0 0 2-2v-4m-6-6V3a2 2 0 0 0-2-2h-4" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
