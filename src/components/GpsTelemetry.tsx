import { Crosshair, Gauge, Navigation } from 'lucide-react';
import { useLiveLocation } from '../store';
import type { GpsStatus } from '../store';
import { Card } from './ui';

const STATUS_LABEL: Record<GpsStatus, string> = {
  searching: 'Acquiring GPS...',
  active: 'GPS Active',
  denied: 'Offline - Permission blocked',
  unavailable: 'Offline - No signal',
  timeout: 'Offline - Timed out',
  unsupported: 'Offline - Not supported',
};

const RETRYABLE: GpsStatus[] = ['denied', 'unavailable', 'timeout'];

interface GpsTelemetryProps {
  retry: () => void;
}

export default function GpsTelemetry({ retry }: GpsTelemetryProps) {
  const { status, accuracy, speed } = useLiveLocation();
  const active = status === 'active';
  const dotColor = active ? '#00E5A0' : status === 'searching' ? '#F59E0B' : '#FF1F3D';

  return (
    <Card accent={dotColor}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className="rounded-full"
            style={{ width: 8, height: 8, background: dotColor, boxShadow: `0 0 10px ${dotColor}` }}
          />
          <span className="font-mono text-xs font-bold" style={{ color: dotColor }}>{STATUS_LABEL[status]}</span>
        </div>
        <div className="flex items-center gap-4">
          <Metric icon={<Crosshair size={12} />} label="Accuracy" value={accuracy !== null ? `${accuracy} m` : '--'} />
          <Metric icon={<Gauge size={12} />} label="Speed" value={speed !== null ? `${Math.round(speed)} km/h` : '--'} />
        </div>
      </div>

      {RETRYABLE.includes(status) && (
        <button
          onClick={retry}
          className="no-tap mt-3 w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all duration-200 hover:brightness-110 active:scale-95"
          style={{ background: 'rgba(0,229,160,0.1)', border: '1px solid rgba(0,229,160,0.3)', color: '#00E5A0' }}
        >
          <Navigation size={16} /> Enable GPS / Location Permission
        </button>
      )}
    </Card>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex flex-col items-end">
      <span className="flex items-center gap-1 font-mono uppercase text-text-muted" style={{ fontSize: 8, letterSpacing: '0.8px' }}>
        {icon} {label}
      </span>
      <span className="font-mono text-xs font-bold text-text-primary">{value}</span>
    </div>
  );
}
