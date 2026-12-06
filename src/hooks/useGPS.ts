import { useCallback, useEffect, useRef } from 'react';
import { bearingDeg, haversine } from '../lib';
import { useLiveLocation } from '../store';
import type { GpsStatus } from '../store';

const GEO_OPTIONS: PositionOptions = { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 };
const MIN_HEADING_MOVE_M = 3;

const ERROR_STATUS: Record<number, GpsStatus> = { 1: 'denied', 2: 'unavailable', 3: 'timeout' };

// Starts a live position watch and feeds every fix into the live location store. Returns a retry function.
export function useGPS(): () => void {
  const watchIdRef = useRef<number | null>(null);
  const prevFixRef = useRef<{ lat: number; lng: number } | null>(null);

  const start = useCallback(() => {
    const { setFix, setStatus } = useLiveLocation.getState();
    if (!navigator.geolocation) {
      setStatus('unsupported');
      return;
    }
    if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
    setStatus('searching');

    watchIdRef.current = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const prev = prevFixRef.current;
        const movedM = prev ? haversine(prev.lat, prev.lng, coords.latitude, coords.longitude) * 1000 : 0;
        const computedHeading = prev && movedM >= MIN_HEADING_MOVE_M
          ? bearingDeg(prev.lat, prev.lng, coords.latitude, coords.longitude)
          : null;
        const heading = typeof coords.heading === 'number' && Number.isFinite(coords.heading) ? coords.heading : computedHeading;
        const speed = typeof coords.speed === 'number' && Number.isFinite(coords.speed) ? Math.max(0, coords.speed * 3.6) : null;

        prevFixRef.current = { lat: coords.latitude, lng: coords.longitude };
        setFix({ lat: coords.latitude, lng: coords.longitude, heading, speed, accuracy: Math.round(coords.accuracy) });
      },
      (err) => {
        useLiveLocation.getState().setStatus(ERROR_STATUS[err.code] ?? 'unavailable');
      },
      GEO_OPTIONS,
    );
  }, []);

  useEffect(() => {
    start();
    return () => {
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      prevFixRef.current = null;
      useLiveLocation.getState().reset();
    };
  }, [start]);

  return start;
}
