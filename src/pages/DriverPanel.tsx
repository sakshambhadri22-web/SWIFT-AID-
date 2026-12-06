import { useEffect, useState } from 'react';
import {
  Star, Phone, Navigation, Check, X, Car, Clock, MapPin, Power,
  AlertTriangle, Navigation2, PackageCheck, Bell, Building2, Trophy,
  Siren, Droplet, Loader2,
} from 'lucide-react';
import { useAuth, useSos, useLiveLocation } from '../store';
import { useGPS } from '../hooks/useGPS';
import GpsTelemetry from '../components/GpsTelemetry';
import { resolveDriverPosition } from '../location';
import { Card, Badge, Button, EmptyState, StatPill, Toggle, SectionLabel } from '../components/ui';
import SmartMap from '../components/SmartMap';
import { haversine, calcEta, calcFare, fmtTime, fmtMoney } from '../lib';
import { MOCK_TRIPS } from '../mockData';

type DriverState = 'offline' | 'online_idle' | 'incoming' | 'active_trip' | 'trip_complete';

function navigateTo(lat: number, lng: number, label: string) {
  const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&destination_place_id=${encodeURIComponent(label)}&travelmode=driving`;
  window.open(url, '_blank');
}

export default function DriverPanel() {
  const { user, updateProfile } = useAuth();
  const { activeSos, incomingEmergency, driverAccept, driverReject, completeTrip } = useSos();
  const [driverState, setDriverState] = useState<DriverState>('online_idle');
  const [completedTrip, setCompletedTrip] = useState<any>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectedMessage, setRejectedMessage] = useState('');
  const retryGps = useGPS();
  const live = useLiveLocation();
  const referenceSos = incomingEmergency ?? activeSos;
  const [driverLat, driverLng] = resolveDriverPosition(
    live.lat !== null && live.lng !== null ? [live.lat, live.lng] : null,
    referenceSos ? [referenceSos.latitude, referenceSos.longitude] : null,
  );
  const driverHeading = live.heading;

  // Restore and sync SOS dispatch state across browser tabs
  useEffect(() => {
    useSos.getState().syncFromStorage();
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'swiftaid_sos_state') {
        useSos.getState().syncFromStorage();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Sync state with SOS store
  useEffect(() => {
    if (incomingEmergency && incomingEmergency.status === 'ACTIVE' && user?.is_available) {
      setDriverState('incoming');
    } else if (activeSos?.driver_id === 'd1' && activeSos.status !== 'COMPLETED') {
      setDriverState('active_trip');
    } else if (completedTrip) {
      setDriverState('trip_complete');
    } else if (user?.is_available) {
      setDriverState('online_idle');
    } else {
      setDriverState('offline');
    }
  }, [incomingEmergency, activeSos?.driver_id, activeSos?.status, user?.is_available, completedTrip]);

  const toggleAvailability = () => {
    updateProfile({ is_available: !user?.is_available });
  };

  const handleAccept = () => {
    setActionLoading(true);
    driverAccept();
    setActionLoading(false);
  };

  const handleReject = () => {
    setActionLoading(true);
    driverReject();
    setRejectedMessage('You rejected. Next driver will be notified.');
    setTimeout(() => setRejectedMessage(''), 4000);
    setActionLoading(false);
  };

  const handleArriveHospital = () => {
    setActionLoading(true);
    const trip = {
      id: 't_' + Date.now(),
      patient_name: activeSos?.patient_name || 'Patient',
      hospital_name: activeSos?.hospital_name || 'Hospital',
      distance_km: activeSos?.distance_km || 3.2,
      fare_amount: activeSos?.fare_amount || 180,
      driver_payout: (activeSos?.fare_amount || 180) * 0.9,
    };
    completeTrip();
    setCompletedTrip(trip);
    setActionLoading(false);
  };

  if (!user) return null;

  // ═══ FULL-SCREEN EMERGENCY REQUEST ═══
  if (driverState === 'incoming' && incomingEmergency) {
    return (
      <EmergencyRequestCard
        sos={incomingEmergency}
        driverLat={driverLat}
        driverLng={driverLng}
        onAccept={handleAccept}
        onReject={handleReject}
        actionLoading={actionLoading}
      />
    );
  }

  const online = user.is_available ?? true;
  const todayTrips = MOCK_TRIPS.filter(t => new Date(t.start_time).toDateString() === new Date().toDateString()).length;

  return (
    <div className="space-y-4 pb-4" style={{ animation: 'panelEnter 0.25s ease' }}>
      {rejectedMessage && (
        <div className="rounded-md px-4 py-3 text-center text-sm font-semibold animate-fade-in" style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)', color: '#F59E0B' }}>
          {rejectedMessage}
        </div>
      )}

      <GpsTelemetry retry={retryGps} />

      {/* HEADER */}
      <Card accent="#00E5A0">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center font-heading font-bold text-teal" style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(0,229,160,0.15)', border: '1px solid rgba(0,229,160,0.2)', fontSize: 18 }}>{user.name.charAt(0)}</div>
            <div>
              <div className="font-heading font-bold text-text-primary">Hi {user.name.split(' ')[0]}</div>
              <div className="text-xs text-text-secondary flex items-center gap-1"><Car size={11} /> {user.vehicle_type} · {user.vehicle_number}</div>
              <div className="text-xs text-text-secondary flex items-center gap-1"><Star size={11} className="text-amber fill-amber" /> {user.rating?.toFixed(1)} · {user.total_trips} trips</div>
            </div>
          </div>
          <div className="flex flex-col items-center gap-1">
            <Toggle checked={online} onChange={toggleAvailability} />
            <span className="font-mono font-bold" style={{ fontSize: 10, color: online ? '#10B981' : '#445566' }}>{online ? 'Online' : 'Offline'}</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <StatPill label="Today" value={fmtMoney(user.today_earnings || 0)} color="#00E5A0" />
          <StatPill label="This Month" value={fmtMoney(user.month_earnings || 0)} color="#0EA5E9" />
        </div>
      </Card>

      {/* OFFLINE */}
      {driverState === 'offline' && (
        <>
          <div className="rounded-md px-4 py-3 text-center" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <div className="text-sm font-bold text-text-secondary">You are Offline</div>
            <div className="text-xs text-text-muted mt-1">Go online to receive emergency requests</div>
          </div>
          <Button variant="teal" onClick={toggleAvailability} className="w-full text-base"><Power size={16} /> Go Online</Button>
        </>
      )}

      {/* ONLINE IDLE */}
      {driverState === 'online_idle' && (
        <div className="rounded-md px-4 py-3 flex items-center gap-2" style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.2)' }}>
          <span className="rounded-full bg-green animate-live-pulse" style={{ width: 8, height: 8 }} />
          <span className="text-sm font-bold text-green">Online — Ready for emergencies</span>
        </div>
      )}

      {/* ACTIVE TRIP */}
      {driverState === 'active_trip' && activeSos && (
        <Card accent="#0EA5E9">
          <div className="flex items-center gap-2 mb-3"><span className="rounded-full bg-blue animate-live-pulse" style={{ width: 8, height: 8 }} /><span className="font-heading font-bold text-blue text-sm">Active Trip</span></div>
          <div className="mb-3 rounded-lg overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 4px 24px rgba(0,0,0,0.4)' }}>
            <SmartMap patientLat={activeSos.latitude} patientLng={activeSos.longitude} driverLat={driverLat} driverLng={driverLng} driverHeading={driverHeading} hospital={{ name: activeSos.hospital_name, latitude: activeSos.hospital_lat, longitude: activeSos.hospital_lng } as any} height={200} isTracking />
          </div>
          <div className="rounded-md px-3 py-3 mb-2" style={{ border: '1px solid rgba(245,158,11,0.4)', background: 'rgba(245,158,11,0.05)' }}>
            <div className="flex items-center gap-2 mb-1">
              <span className="flex items-center justify-center font-bold text-black" style={{ width: 20, height: 20, borderRadius: '50%', background: '#F59E0B', fontSize: 10 }}>1</span>
              <span className="text-xs font-bold text-text-primary">Go to Patient</span>
            </div>
            <div className="text-[10px] text-text-secondary">{activeSos.patient_name}</div>
            <div className="text-[10px] text-text-muted flex items-center gap-2 mt-1"><MapPin size={10} /> {activeSos.latitude.toFixed(4)}, {activeSos.longitude.toFixed(4)}</div>
            <button onClick={() => navigateTo(activeSos.latitude, activeSos.longitude, 'Patient Location')} className="no-tap mt-2 w-full rounded-md text-amber text-[11px] font-bold py-1.5 flex items-center justify-center gap-1 transition hover:brightness-125" style={{ border: '1px solid rgba(245,158,11,0.4)' }}><Navigation2 size={12} /> Navigate to Patient</button>
          </div>
          <div className="rounded-md px-3 py-3 mb-3" style={{ border: '1px solid rgba(14,165,233,0.4)', background: 'rgba(14,165,233,0.05)' }}>
            <div className="flex items-center gap-2 mb-1">
              <span className="flex items-center justify-center font-bold text-white" style={{ width: 20, height: 20, borderRadius: '50%', background: '#0EA5E9', fontSize: 10 }}>2</span>
              <span className="text-xs font-bold text-text-primary">Take to Hospital</span>
            </div>
            <div className="text-[10px] text-text-secondary">{activeSos.hospital_name}</div>
            <div className="text-[10px] text-text-muted">{activeSos.hospital_address}</div>
            {activeSos.hospital_lat != null && activeSos.hospital_lng != null && <button onClick={() => navigateTo(activeSos.hospital_lat as number, activeSos.hospital_lng as number, activeSos.hospital_name ?? 'Hospital')} className="no-tap mt-2 w-full rounded-md text-blue text-[11px] font-bold py-1.5 flex items-center justify-center gap-1 transition hover:brightness-125" style={{ border: '1px solid rgba(14,165,233,0.4)' }}><Navigation2 size={12} /> Navigate to Hospital</button>}
          </div>
          <Button variant="teal" onClick={handleArriveHospital} disabled={actionLoading} className="w-full"><Check size={14} /> Arrived at Hospital</Button>
        </Card>
      )}

      {/* TRIP COMPLETE */}
      {driverState === 'trip_complete' && completedTrip && (
        <div className="space-y-4" style={{ animation: 'panelEnter 0.3s ease' }}>
          <Card accent="#10B981">
            <div className="text-center py-4">
              <div className="flex items-center justify-center mx-auto mb-4 text-green" style={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(16,185,129,0.15)', border: '2px solid rgba(16,185,129,0.3)', animation: 'emergencyPulse 2s infinite' }}>
                <PackageCheck size={32} />
              </div>
              <h2 className="font-heading font-bold text-green text-lg mb-1">Trip Complete!</h2>
              <p className="text-xs text-text-secondary">Great job {user.name.split(' ')[0]}! Patient safely delivered</p>
            </div>
            <div className="rounded-md px-4 py-3 text-center mb-3" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)' }}>
              <div className="font-heading font-extrabold text-green" style={{ fontSize: 28, textShadow: '0 0 20px rgba(0,229,160,0.3)' }}>{fmtMoney(completedTrip.driver_payout)}</div>
              <div className="text-xs text-text-muted mt-1">credited to your account</div>
            </div>
            <div className="grid grid-cols-2 gap-2 mb-3">
              <InfoCell label="Fare" value={fmtMoney(completedTrip.fare_amount)} color="#00E5A0" />
              <InfoCell label="Distance" value={`${completedTrip.distance_km.toFixed(1)} km`} color="#F59E0B" />
              <InfoCell label="Patient" value={completedTrip.patient_name} />
              <InfoCell label="Hospital" value={completedTrip.hospital_name} />
            </div>
            <div className="grid grid-cols-2 gap-2 mb-3">
              <StatPill label="Today Trips" value={todayTrips + 1} color="#0EA5E9" />
              <StatPill label="Earned Today" value={fmtMoney((user.today_earnings || 0) + completedTrip.driver_payout)} color="#00E5A0" />
            </div>
            <div className="rounded-md px-4 py-3 mb-3" style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)' }}>
              <div className="flex items-center gap-2 mb-2"><Trophy size={16} className="text-amber" /><span className="text-xs font-bold text-amber">Milestone Bonus</span></div>
              <div className="text-xs text-text-secondary mb-1">3 more trips for ₹500 bonus!</div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                <div className="h-full rounded-full transition-all duration-500" style={{ width: '82%', background: 'linear-gradient(90deg, #F59E0B, #D97706)' }} />
              </div>
            </div>
            <Button variant="teal" onClick={() => setCompletedTrip(null)} className="w-full">Back to Dashboard</Button>
          </Card>
        </div>
      )}

      {/* STATS + HISTORY */}
      {driverState !== 'active_trip' && driverState !== 'incoming' && driverState !== 'trip_complete' && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <StatPill label="Today Trips" value={todayTrips} color="#0EA5E9" />
            <StatPill label="Earned" value={fmtMoney(user.today_earnings || 0)} color="#00E5A0" />
            <StatPill label="Rating" value={user.rating?.toFixed(1) || '5.0'} color="#F59E0B" />
          </div>
          <Card accent="#0EA5E9">
            <SectionLabel>Recent Trips</SectionLabel>
            {MOCK_TRIPS.length === 0 ? <EmptyState label="No trips yet" /> : (
              <div className="space-y-2">
                {MOCK_TRIPS.slice(0, 8).map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-md px-3 py-2.5 transition-all duration-200 hover:bg-white/5" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <div>
                      <div className="text-xs font-semibold text-text-primary flex items-center gap-1"><Siren size={10} className="text-red" /> {t.patient_name}</div>
                      <div className="text-[10px] text-text-muted">{fmtTime(t.start_time)} · {t.hospital_name} · {t.distance_km.toFixed(1)}km</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-bold text-teal">{fmtMoney(t.fare_amount)}</div>
                      <Badge color={t.status === 'COMPLETED' ? '#10B981' : '#64748B'}>{t.status === 'COMPLETED' ? '✓ Paid' : t.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card accent="#F59E0B">
            <div className="flex items-center gap-2 mb-3"><Trophy size={16} className="text-amber" /><span className="text-sm font-bold text-amber">3 more trips for ₹500 bonus!</span></div>
            <div className="h-2 rounded-full overflow-hidden mb-2" style={{ background: 'rgba(255,255,255,0.06)' }}>
              <div className="h-full rounded-full transition-all duration-500" style={{ width: '82%', background: 'linear-gradient(90deg, #F59E0B, #D97706)' }} />
            </div>
            <div className="text-[10px] text-text-muted">Safe trips: 247 / 250</div>
          </Card>
        </>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════
// EMERGENCY REQUEST CARD
// ═══════════════════════════════════════════
function EmergencyRequestCard({ sos, driverLat, driverLng, onAccept, onReject, actionLoading }: {
  sos: any;
  driverLat: number | null;
  driverLng: number | null;
  onAccept: () => void;
  onReject: () => void;
  actionLoading: boolean;
}) {
  const [timer, setTimer] = useState(30);

  useEffect(() => {
    if ('vibrate' in navigator) navigator.vibrate([500, 200, 500, 200, 500]);
  }, []);

  useEffect(() => {
    if (timer <= 0) { onReject(); return; }
    const t = setTimeout(() => setTimer((p) => p - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer]);

  const pickupDist = driverLat !== null && driverLng !== null ? haversine(driverLat, driverLng, sos.latitude, sos.longitude) : null;
  const hospital = sos.hospital_name ? { latitude: sos.hospital_lat, longitude: sos.hospital_lng, name: sos.hospital_name } : null;
  const hospitalLegKm = hospital ? haversine(sos.latitude, sos.longitude, hospital.latitude, hospital.longitude) : 0;
  const totalDist = pickupDist !== null ? pickupDist + hospitalLegKm : null;
  const fare = totalDist !== null ? calcFare(totalDist) : null;

  const timerColor = timer > 15 ? '#10B981' : timer > 8 ? '#F59E0B' : '#FF1F3D';

  return (
    <div className="fixed inset-0 z-50 flex flex-col" style={{ background: '#050A14', animation: 'panelEnter 0.2s ease', maxWidth: '28rem', margin: '0 auto' }}>
      <div className="px-4 pt-6 pb-4">
        <div className="rounded-xl px-4 py-3 text-center" style={{ background: 'linear-gradient(135deg, #FF1F3D, #CC0020)', boxShadow: '0 4px 30px rgba(255,31,61,0.4)' }}>
          <div className="flex items-center justify-center gap-2 text-white">
            <Siren size={24} style={{ animation: 'emergencyPulse 1s infinite' }} />
            <span className="font-heading font-black" style={{ fontSize: 20, letterSpacing: '2px' }}>EMERGENCY REQUEST</span>
          </div>
        </div>
      </div>

      <div className="px-4 mb-3">
        <div className="rounded-xl p-4" style={{ background: 'rgba(15,24,40,0.8)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(10px)' }}>
          <div className="flex items-center gap-3 mb-3">
            <div className="flex items-center justify-center" style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(255,31,61,0.15)', border: '1px solid rgba(255,31,61,0.2)' }}>
              <MapPin size={18} className="text-red" />
            </div>
            <div className="flex-1">
              <div className="font-mono uppercase text-text-muted" style={{ fontSize: 10, letterSpacing: '0.8px' }}>PICKUP · {pickupDist !== null ? `${pickupDist.toFixed(1)} km from you` : 'Waiting for GPS'}</div>
              <div className="text-sm font-bold text-text-primary">{sos.patient_name}</div>
              <div className="text-[10px] text-text-muted">{sos.latitude.toFixed(4)}, {sos.longitude.toFixed(4)}</div>
            </div>
          </div>
          <div className="flex justify-center mb-3">
            <div style={{ width: 2, height: 20, background: 'rgba(255,255,255,0.1)' }} />
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center" style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(14,165,233,0.15)', border: '1px solid rgba(14,165,233,0.2)' }}>
              <Building2 size={18} className="text-blue" />
            </div>
            <div className="flex-1">
              <div className="font-mono uppercase text-text-muted" style={{ fontSize: 10, letterSpacing: '0.8px' }}>DROP AT HOSPITAL</div>
              <div className="text-sm font-bold text-text-primary">{sos.hospital_name || 'Nearest Hospital'}</div>
              <div className="text-[10px] text-text-muted">{totalDist !== null ? `${totalDist.toFixed(1)} km total route` : 'Route pending GPS'}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 mb-3">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl p-3 text-center" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)' }}>
            <div className="font-heading font-black text-green" style={{ fontSize: 22 }}>{fare ? fmtMoney(fare.fare) : '--'}</div>
            <div className="font-mono uppercase text-text-muted" style={{ fontSize: 9, letterSpacing: '0.5px' }}>Guaranteed Payment</div>
          </div>
          <div className="rounded-xl p-3 text-center" style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)' }}>
            <div className="text-sm font-bold text-amber">{sos.emergency_type}</div>
            <div className="text-[10px] text-text-muted">{sos.patient_condition || 'Handle with care'}</div>
            {sos.patient_blood_group && <div className="text-[10px] text-red flex items-center justify-center gap-1 mt-0.5"><Droplet size={9} /> {sos.patient_blood_group}</div>}
          </div>
        </div>
      </div>

      {sos.patient_allergy && sos.patient_allergy !== 'None' && (
        <div className="px-4 mb-3">
          <div className="rounded-lg px-3 py-2 flex items-center gap-2" style={{ background: 'rgba(255,31,61,0.06)', border: '1px solid rgba(255,31,61,0.2)' }}>
            <AlertTriangle size={14} className="text-red" />
            <span className="text-xs text-red font-semibold">Allergy: {sos.patient_allergy}</span>
          </div>
        </div>
      )}

      <div className="px-4 mb-4">
        <div className="h-1.5 rounded-full overflow-hidden mb-2" style={{ background: 'rgba(255,255,255,0.08)' }}>
          <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${(timer / 30) * 100}%`, background: timerColor }} />
        </div>
        <div className="text-center text-xs text-text-muted">Auto-decline in <span className="font-bold font-mono" style={{ color: timerColor }}>{timer}</span> seconds</div>
      </div>

      <div className="px-4 pb-6 mt-auto">
        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={onReject} disabled={actionLoading} className="no-tap rounded-xl py-4 font-heading font-bold transition-all duration-150 hover:brightness-110 active:scale-95 disabled:opacity-50" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', color: '#8899BB', fontSize: 15 }}>
            <span className="flex items-center justify-center gap-2"><X size={18} /> Decline</span>
          </button>
          <button onClick={onAccept} disabled={actionLoading} className="no-tap rounded-xl py-4 font-heading font-black transition-all duration-150 hover:brightness-110 active:scale-95 disabled:opacity-50" style={{ background: 'linear-gradient(135deg, #10B981, #059669)', color: '#000', fontSize: 15, boxShadow: '0 4px 20px rgba(16,185,129,0.35)' }}>
            <span className="flex items-center justify-center gap-2">{actionLoading ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />} Accept</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function InfoCell({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded-md px-3 py-2.5 transition-all duration-200" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="font-mono uppercase" style={{ fontSize: 8, color: '#445566', letterSpacing: '0.8px', marginBottom: '4px' }}>{label}</div>
      <div className="text-[12.5px] font-semibold" style={{ color: color || '#F0F6FF' }}>{value}</div>
    </div>
  );
}
