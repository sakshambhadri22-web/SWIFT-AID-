import { useEffect, useState } from 'react';
import {
  Activity, Phone, Clock, Ambulance, Building2, AlertTriangle, CheckCircle2, Loader2,
} from 'lucide-react';
import { useSos } from '../store';
import SmartMap from '../components/SmartMap';
import { Loading } from '../components/ui';
import { calcEta, haversine } from '../lib';
import { MOCK_HOSPITALS } from '../mockData';

export default function TrackPage({ code }: { code: string }) {
  const { activeSos } = useSos();
  const [loading, setLoading] = useState(true);
  const [driverLoc, setDriverLoc] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    // Simulate loading
    const t = setTimeout(() => setLoading(false), 800);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!activeSos || activeSos.status === 'COMPLETED') return;
    setDriverLoc({ lat: 30.32, lng: 78.05 });
  }, [activeSos?.id, activeSos?.status]);

  if (loading) return <Loading label="Loading live tracking…" />;

  // If no active SOS, show a mock completed trip for demo
  const sos = activeSos || {
    id: 'demo',
    patient_name: 'Ramesh Kumar',
    patient_blood_group: 'B+',
    emergency_type: 'GENERAL',
    status: 'COMPLETED',
    latitude: 30.3165,
    longitude: 78.0322,
    hospital_lat: 30.3165,
    hospital_lng: 78.0322,
    hospital_name: 'Doon Hospital',
    hospital_address: 'New Road, Dehradun',
    driver_name: 'Suresh Negi',
    driver_phone: '9800112345',
    vehicle_type: 'Tata Sumo',
    vehicle_number: 'UK07AB1234',
  } as any;

  const hospital = MOCK_HOSPITALS[0];
  const status = sos.status;
  const driverName = sos.driver_name;
  const driverPhone = sos.driver_phone;
  const vehicleNumber = sos.vehicle_number;
  const vehicleType = sos.vehicle_type;
  const patientName = sos.patient_name;

  const statusLabel = status === 'ACTIVE' ? 'Waiting for Driver' :
    status === 'DRIVER_ASSIGNED' ? 'Driver En Route' :
    status === 'IN_TRANSIT' ? 'Patient Picked Up' :
    status === 'DELIVERED' || status === 'COMPLETED' ? 'At Hospital' :
    status === 'CANCELLED' ? 'Cancelled' : status;

  const statusColor = status === 'COMPLETED' || status === 'DELIVERED' ? '#10B981' :
    status === 'CANCELLED' ? '#445566' :
    status === 'IN_TRANSIT' ? '#0EA5E9' : '#FF1F3D';

  const distToPatient = driverLoc ? haversine(sos.latitude, sos.longitude, driverLoc.lat, driverLoc.lng) : 0;
  const distToHospital = hospital ? haversine(sos.latitude, sos.longitude, hospital.latitude, hospital.longitude) : 0;
  const etaPatient = status === 'DRIVER_ASSIGNED' && driverLoc ? calcEta(distToPatient) : 0;
  const etaHospital = status === 'IN_TRANSIT' && hospital ? calcEta(distToHospital) : 0;

  const steps = [
    { label: 'SOS Triggered', done: true, active: false },
    { label: 'Driver Assigned', done: status !== 'ACTIVE', active: status === 'DRIVER_ASSIGNED' },
    { label: 'Patient Picked Up', done: status === 'IN_TRANSIT' || status === 'DELIVERED' || status === 'COMPLETED', active: status === 'IN_TRANSIT' },
    { label: 'At Hospital', done: status === 'DELIVERED' || status === 'COMPLETED', active: status === 'DELIVERED' || status === 'COMPLETED' },
  ];

  return (
    <div className="min-h-screen max-w-md mx-auto" style={{ background: '#050A14' }}>
      <header className="sticky top-0 z-30 px-4 py-3 flex items-center gap-2" style={{ background: 'rgba(5,10,20,0.8)', backdropFilter: 'blur(24px)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div className="flex items-center justify-center text-white" style={{ width: 34, height: 34, borderRadius: 10, background: 'linear-gradient(135deg, #FF1F3D, #CC0020)', boxShadow: '0 0 20px rgba(255,31,61,0.4), 0 0 40px rgba(255,31,61,0.15)' }}>
          <Activity size={18} />
        </div>
        <div>
          <div className="font-heading font-bold text-text-primary text-sm leading-none" style={{ letterSpacing: '-0.5px' }}>SwiftAid Live Track</div>
          <div className="text-[10px] text-text-muted leading-none mt-0.5">{patientName}'s Emergency</div>
        </div>
        <div className="ml-auto flex items-center gap-1.5" style={{ background: 'rgba(0,229,160,0.08)', border: '1px solid rgba(0,229,160,0.2)', borderRadius: 20, padding: '4px 10px' }}>
          <span className="rounded-full bg-teal animate-live-pulse" style={{ width: 6, height: 6 }} />
          <span className="font-mono font-bold text-teal" style={{ fontSize: 9 }}>LIVE</span>
        </div>
      </header>

      <main className="px-4 py-4 space-y-3" style={{ animation: 'panelEnter 0.25s ease' }}>
        {/* Tracker Steps */}
        <div className="flex items-center justify-between px-2">
          {steps.map((s, i) => (
            <div key={i} className="flex items-center flex-1 last:flex-none">
              <div className="flex flex-col items-center gap-1">
                <div className="flex items-center justify-center font-bold transition-all duration-300" style={{
                  width: 24, height: 24, borderRadius: '50%',
                  background: s.done ? '#00E5A0' : s.active ? '#FF1F3D' : 'rgba(255,255,255,0.06)',
                  border: s.done ? '2px solid #00E5A0' : s.active ? '2px solid #FF1F3D' : '2px solid rgba(255,255,255,0.08)',
                  boxShadow: s.done ? '0 0 12px rgba(0,229,160,0.5)' : s.active ? '0 0 12px rgba(255,31,61,0.5)' : 'none',
                  color: s.done ? '#000' : s.active ? '#fff' : '#445566',
                  fontSize: 10,
                  animation: s.active ? 'activeStep 1s infinite' : 'none',
                }}>
                  {s.done ? '✓' : i + 1}
                </div>
                <span className="font-mono text-center" style={{
                  fontSize: 7.5,
                  color: s.done ? '#00E5A0' : s.active ? '#F0F6FF' : '#445566',
                  fontWeight: s.active ? 700 : 400,
                  maxWidth: 50,
                }}>{s.label}</span>
              </div>
              {i < steps.length - 1 && (
                <div className="flex-1 h-0.5 mx-1 rounded-full" style={{
                  background: steps[i + 1].done ? '#00E5A0' : 'rgba(255,255,255,0.06)',
                  transition: 'background 0.3s ease',
                }} />
              )}
            </div>
          ))}
        </div>

        {/* Map */}
        <div className="rounded-lg overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 4px 24px rgba(0,0,0,0.4), inset 0 0 0 1px rgba(255,255,255,0.05)' }}>
          <SmartMap
            patientLat={sos.latitude}
            patientLng={sos.longitude}
            driverLat={driverLoc?.lat}
            driverLng={driverLoc?.lng}
            hospital={hospital as any}
            height={240}
            isTracking
          />
        </div>

        {/* Status + ETA HUD */}
        <div className="rounded-lg p-4 relative overflow-hidden" style={{ background: 'rgba(15,24,40,0.8)', border: '1px solid rgba(255,255,255,0.06)', backdropFilter: 'blur(10px)' }}>
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: `linear-gradient(90deg, ${statusColor}, transparent)` }} />
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono uppercase text-text-muted" style={{ fontSize: 8.5, letterSpacing: '0.8px' }}>Status</span>
            <span className="font-mono font-bold px-3 py-1 rounded-full" style={{ background: `${statusColor}1A`, border: `1px solid ${statusColor}40`, color: statusColor, fontSize: 9 }}>
              {statusLabel}
            </span>
          </div>
          {status === 'DRIVER_ASSIGNED' && etaPatient > 0 && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-text-secondary"><Clock size={14} className="text-amber" /> ETA to Patient</div>
              <div className="font-heading font-extrabold text-teal" style={{ fontSize: 22, textShadow: '0 0 20px rgba(0,229,160,0.5)' }}>{etaPatient} <span className="text-sm">min</span></div>
            </div>
          )}
          {status === 'IN_TRANSIT' && etaHospital > 0 && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-text-secondary"><Clock size={14} className="text-blue" /> ETA to Hospital</div>
              <div className="font-heading font-extrabold text-teal" style={{ fontSize: 22, textShadow: '0 0 20px rgba(0,229,160,0.5)' }}>{etaHospital} <span className="text-sm">min</span></div>
            </div>
          )}
          {(status === 'DELIVERED' || status === 'COMPLETED') && (
            <div className="flex items-center gap-2 text-xs text-green"><CheckCircle2 size={14} /> Patient has arrived at hospital</div>
          )}
        </div>

        {/* Driver Card */}
        {driverName && (
          <div className="rounded-lg p-4 relative overflow-hidden" style={{ background: 'rgba(15,24,40,0.8)', border: '1px solid rgba(255,255,255,0.06)', backdropFilter: 'blur(10px)' }}>
            <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #00E5A0, transparent)' }} />
            <div className="text-xs font-semibold text-text-secondary mb-2 flex items-center gap-1"><Ambulance size={12} /> Driver</div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center text-teal font-heading font-bold" style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(0,229,160,0.15)', border: '1px solid rgba(0,229,160,0.2)' }}>{driverName.charAt(0)}</div>
                <div>
                  <div className="text-sm font-semibold text-text-primary">{driverName}</div>
                  <div className="text-xs text-text-muted">{vehicleType || ''} {vehicleNumber || ''}</div>
                </div>
              </div>
              {driverPhone && (
                <a href={`tel:${driverPhone}`} className="no-tap flex items-center justify-center text-green transition-all duration-200 hover:scale-110" style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(16,185,129,0.15)' }}>
                  <Phone size={18} />
                </a>
              )}
            </div>
          </div>
        )}

        {/* Hospital Card */}
        {hospital && (
          <div className="rounded-lg p-4 relative overflow-hidden" style={{ background: 'rgba(15,24,40,0.8)', border: '1px solid rgba(255,255,255,0.06)', backdropFilter: 'blur(10px)' }}>
            <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #0EA5E9, transparent)' }} />
            <div className="text-xs font-semibold text-text-secondary mb-2 flex items-center gap-1"><Building2 size={12} /> Hospital</div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center text-blue" style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(14,165,233,0.15)', border: '1px solid rgba(14,165,233,0.2)' }}>
                  <Building2 size={20} />
                </div>
                <div>
                  <div className="text-sm font-semibold text-text-primary">{hospital.name}</div>
                  <div className="text-xs text-text-muted">{hospital.address || ''}</div>
                </div>
              </div>
              {hospital.phone && (
                <a href={`tel:${hospital.phone}`} className="no-tap flex items-center justify-center text-green transition-all duration-200 hover:scale-110" style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(16,185,129,0.15)' }}>
                  <Phone size={18} />
                </a>
              )}
            </div>
          </div>
        )}

        {/* Emergency Info */}
        <div className="rounded-lg p-4 relative overflow-hidden" style={{ background: 'rgba(15,24,40,0.8)', border: '1px solid rgba(255,255,255,0.06)', backdropFilter: 'blur(10px)' }}>
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #FF1F3D, transparent)' }} />
          <div className="text-xs font-semibold text-text-secondary mb-2">Emergency Type</div>
          <div className="text-sm font-heading font-bold text-red">{sos.emergency_type}</div>
          {sos.patient_blood_group && (
            <div className="text-xs text-text-muted mt-1">Blood Group: {sos.patient_blood_group}</div>
          )}
        </div>

        <div className="flex items-center justify-center gap-2 text-[10px] text-text-muted">
          <Loader2 size={12} className="animate-spin" />
          Auto-updating every 5 seconds
        </div>
      </main>
    </div>
  );
}
