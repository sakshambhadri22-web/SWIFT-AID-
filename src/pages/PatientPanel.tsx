import { useEffect, useState } from 'react';
import {
  Phone, Star, Navigation, X, ShieldCheck, Heart, Mic, Watch, LayoutGrid,
  Power, Droplet, AlertTriangle, CheckCircle2, MapPin, Bell, Loader2,
  UserPlus, Trash2, Building2, Search,
} from 'lucide-react';
import { useAuth, useSos } from '../store';
import { Card, Badge, Button, EmptyState, SectionLabel } from '../components/ui';
import { DEFAULT_DRIVER, DEFAULT_PATIENT } from '../location';
import SmartMap from '../components/SmartMap';
import { EMERGENCY_TYPES, fmtTime, bloodColor } from '../lib';
import type { EmergencyType } from '../types';
import { MOCK_HOSPITALS } from '../mockData';

type SosPhase = 'idle' | 'finding' | 'active';

const STEPS = ['SOS Triggered', 'Driver Assigned', 'Driver En Route', 'Patient Picked Up', 'At Hospital', 'Completed'];

export default function PatientPanel() {
  const { user } = useAuth();
  const { activeSos, triggerSos, cancelSos, familyMembers, addFamilyMember, removeFamilyMember } = useSos();
  const [phase, setPhase] = useState<SosPhase>('idle');
  const [emergencyType, setEmergencyType] = useState<EmergencyType>('GENERAL');
  const [sosLoading, setSosLoading] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [showFamilyForm, setShowFamilyForm] = useState(false);
  const [familyForm, setFamilyForm] = useState({ name: '', phone: '', whatsapp: '', relationship: 'Wife', is_primary: false });
  const [trackingCode, setTrackingCode] = useState<string | null>(null);

  // Sync phase with activeSos - NO auto-assign, wait for real driver acceptance
  useEffect(() => {
    if (!activeSos) {
      setPhase('idle');
      setTrackingCode(null);
      return;
    }
    if (activeSos.status === 'ACTIVE') {
      // Stay in finding/searching state until a driver manually accepts
      setPhase('finding');
    } else if (activeSos.status === 'DRIVER_ASSIGNED' || activeSos.status === 'IN_TRANSIT') {
      // Driver has manually accepted - show tracking map
      setPhase('active');
      setStepIdx(2);
    } else if (activeSos.status === 'COMPLETED') {
      setStepIdx(5);
      setPhase('active');
    } else {
      setPhase('active');
    }
  }, [activeSos?.id, activeSos?.status]);

  // Listen for cross-tab storage updates (driver accepting from another tab)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'swiftaid_sos_state') {
        useSos.getState().syncFromStorage();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const handleTriggerSos = () => {
    if (!user) return;
    setSosLoading(true);
    const hospital = MOCK_HOSPITALS[0];
    const sos = triggerSos(emergencyType, user, hospital, DEFAULT_PATIENT[0], DEFAULT_PATIENT[1]);
    setTrackingCode(sos.id.slice(-8).toUpperCase());
    setStepIdx(0);
    setPhase('finding');
    setSosLoading(false);
  };

  const handleCancel = () => {
    cancelSos();
    setPhase('idle');
    setTrackingCode(null);
    setStepIdx(0);
  };

  if (!user) return null;

  if (phase === 'finding') {
    return <FindingDriver emergencyType={emergencyType} onCancel={handleCancel} />;
  }

  return (
    <div className="space-y-4 pb-4" style={{ animation: 'panelEnter 0.25s ease' }}>
      {/* Profile Card */}
      <Card accent="#0EA5E9">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center font-heading font-bold text-white" style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(14,165,233,0.1)', border: '1px solid rgba(14,165,233,0.2)', fontSize: 18 }}>
              {user.name.charAt(0)}
            </div>
            <div>
              <div className="font-heading font-bold text-text-primary">{user.name}</div>
              <div className="text-xs text-text-secondary flex items-center gap-1"><Phone size={11} /> {user.phone}</div>
              <div className="text-xs text-text-secondary flex items-center gap-1"><MapPin size={11} /> Uttarakhand</div>
            </div>
          </div>
          <Badge color={bloodColor(user.blood_group || 'O+')}><Droplet size={10} /> {user.blood_group || 'N/A'}</Badge>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <InfoCell label="Condition" value={user.medical_condition || 'None'} />
          <InfoCell label="Allergy" value={user.allergy || 'None'} />
        </div>
        <div className="flex gap-2 mt-3 flex-wrap">
          <Badge color="#10B981"><ShieldCheck size={10} /> Verified</Badge>
          <Badge color="#FF1F3D"><Heart size={10} /> Donor</Badge>
          <Badge color="#0EA5E9"><Phone size={10} /> {user.emergency_contact || '9876543210'}</Badge>
        </div>
      </Card>

      {/* Family Members */}
      <Card accent="#8B5CF6">
        <div className="flex items-center justify-between mb-3">
          <div className="text-xs font-semibold text-text-secondary flex items-center gap-1"><UserPlus size={12} /> Family Members</div>
          <button onClick={() => setShowFamilyForm(!showFamilyForm)} className="no-tap text-[10px] text-teal font-bold transition hover:opacity-80">+ Add</button>
        </div>
        {showFamilyForm && (
          <div className="space-y-2 mb-3 p-3 rounded-md" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <input placeholder="Name" value={familyForm.name} onChange={(e) => setFamilyForm({ ...familyForm, name: e.target.value })} className="input-field" />
            <input placeholder="Phone" value={familyForm.phone} onChange={(e) => setFamilyForm({ ...familyForm, phone: e.target.value })} className="input-field" />
            <input placeholder="WhatsApp (optional)" value={familyForm.whatsapp} onChange={(e) => setFamilyForm({ ...familyForm, whatsapp: e.target.value })} className="input-field" />
            <select value={familyForm.relationship} onChange={(e) => setFamilyForm({ ...familyForm, relationship: e.target.value })} className="input-field">
              <option>Wife</option><option>Husband</option><option>Son</option><option>Daughter</option><option>Mother</option><option>Father</option><option>Brother</option><option>Sister</option><option>Other</option>
            </select>
            <label className="flex items-center gap-2 text-xs text-text-secondary">
              <input type="checkbox" checked={familyForm.is_primary} onChange={(e) => setFamilyForm({ ...familyForm, is_primary: e.target.checked })} />
              Primary emergency contact
            </label>
            <Button variant="teal" onClick={() => {
              if (!familyForm.name || !familyForm.phone) return;
              addFamilyMember({ id: 'fm_' + Date.now(), ...familyForm });
              setFamilyForm({ name: '', phone: '', whatsapp: '', relationship: 'Wife', is_primary: false });
              setShowFamilyForm(false);
            }} className="w-full text-xs">Save Family Member</Button>
          </div>
        )}
        {familyMembers.length === 0 ? <EmptyState label="No family members added" /> : (
          <div className="space-y-2">
            {familyMembers.map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded-md px-3 py-2.5 transition-all duration-200 hover:bg-white/5" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-center text-blue text-xs font-bold" style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(14,165,233,0.15)' }}>{m.name.charAt(0)}</div>
                  <div>
                    <div className="text-xs font-semibold text-text-primary">{m.name} {m.is_primary && <Badge color="#10B981" className="ml-1">Primary</Badge>}</div>
                    <div className="text-[10px] text-text-muted">{m.relationship} · {m.phone}</div>
                  </div>
                </div>
                <button onClick={() => removeFamilyMember(m.id)} className="no-tap text-text-muted hover:text-red transition"><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Tracking Link */}
      {trackingCode && (
        <Card accent="#00E5A0">
          <div className="flex items-center gap-2 mb-2">
            <Navigation size={14} className="text-teal" />
            <span className="text-xs font-semibold text-teal">Family Tracking Link</span>
          </div>
          <div className="text-xs text-text-secondary mb-2">Share this link with family members to track live:</div>
          <div className="rounded-md px-3 py-2 text-xs text-teal font-mono break-all" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
            {window.location.origin}/track/{trackingCode}
          </div>
          <Button variant="ghost" onClick={() => { navigator.clipboard?.writeText(`${window.location.origin}/track/${trackingCode}`); }} className="w-full mt-2 text-xs">Copy Link</Button>
        </Card>
      )}

      {/* SOS Button or Active Status */}
      {phase !== 'active' || !activeSos ? (
        <>
          {/* SOS Button */}
          <div className="flex flex-col items-center py-4">
            <div className="relative flex items-center justify-center" style={{ width: 200, height: 200 }}>
              <div className="sos-pulse-ring" />
              <div className="sos-pulse-ring" style={{ inset: '16px', animationDelay: '0.5s' }} />
              <div className="sos-pulse-ring" style={{ inset: '32px', animationDelay: '1s', borderWidth: '1.5px', borderColor: 'rgba(255,31,61,0.35)' }} />
              <button
                onClick={handleTriggerSos}
                disabled={sosLoading}
                className="no-tap relative flex flex-col items-center justify-center text-white transition-all duration-150 hover:brightness-110 active:scale-95 disabled:opacity-50"
                style={{
                  width: 148, height: 148, borderRadius: '50%',
                  background: 'radial-gradient(circle at 30% 30%, #FF4060, #CC0020, #990010)',
                  border: 'none',
                  boxShadow: '0 0 40px rgba(255,31,61,0.5), 0 0 80px rgba(255,31,61,0.2), 0 0 120px rgba(255,31,61,0.1), inset 0 1px 0 rgba(255,255,255,0.2), inset 0 -2px 0 rgba(0,0,0,0.3)',
                  overflow: 'hidden',
                }}
              >
                <div style={{ position: 'absolute', top: '10%', left: '15%', width: '40%', height: '35%', background: 'rgba(255,255,255,0.12)', borderRadius: '50%', filter: 'blur(8px)', pointerEvents: 'none' }} />
                {sosLoading ? <Loader2 size={26} className="animate-spin" /> : (
                  <span className="font-heading font-black" style={{ fontSize: 26, letterSpacing: '5px', textShadow: '0 2px 8px rgba(0,0,0,0.3)' }}>SOS</span>
                )}
              </button>
            </div>
            <p className="text-xs text-text-muted mt-3 font-mono uppercase tracking-wider">Press to trigger emergency response</p>
          </div>

          {/* Emergency Type Selector */}
          <Card accent="#FF1F3D">
            <SectionLabel>Emergency Type</SectionLabel>
            <div className="flex flex-wrap gap-1.5">
              {EMERGENCY_TYPES.map((e) => (
                <button
                  key={e.value}
                  onClick={() => setEmergencyType(e.value as EmergencyType)}
                  className="no-tap rounded-md px-2.5 py-1.5 text-xs font-bold transition-all duration-200"
                  style={emergencyType === e.value
                    ? { background: e.color, color: '#fff', boxShadow: `0 0 12px ${e.color}40` }
                    : { background: 'rgba(255,255,255,0.03)', color: '#8899BB', border: '1px solid rgba(255,255,255,0.06)' }}
                >
                  {e.label}
                </button>
              ))}
            </div>
          </Card>

          {/* Trigger Methods Grid */}
          <Card accent="#8B5CF6">
            <SectionLabel>Trigger Methods</SectionLabel>
            <div className="grid grid-cols-2 gap-2">
              <TriggerMethod icon={<Power size={18} />} label="Power Button x5" color="#FF1F3D" />
              <TriggerMethod icon={<Mic size={18} />} label="Voice SOS" color="#00E5A0" />
              <TriggerMethod icon={<LayoutGrid size={18} />} label="App Widget" color="#0EA5E9" />
              <TriggerMethod icon={<Watch size={18} />} label="Smartwatch" color="#F59E0B" />
            </div>
          </Card>
        </>
      ) : (
        <ActiveSosView
          activeSos={activeSos}
          stepIdx={stepIdx}
          onCancel={handleCancel}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════
// FINDING DRIVER SCREEN
// ═══════════════════════════════════════════
function FindingDriver({ emergencyType, onCancel }: { emergencyType: string; onCancel: () => void }) {
  const [dots, setDots] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setDots((d) => (d + 1) % 4), 500);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center py-16 px-4" style={{ animation: 'panelEnter 0.3s ease', minHeight: '60vh' }}>
      <div className="relative flex items-center justify-center mb-8" style={{ width: 120, height: 120 }}>
        <div className="absolute inset-0 rounded-full" style={{ background: 'rgba(255,31,61,0.08)', animation: 'emergencyPulse 1.5s infinite' }} />
        <div className="absolute inset-4 rounded-full" style={{ background: 'rgba(255,31,61,0.12)', animation: 'emergencyPulse 1.5s infinite 0.3s' }} />
        <div className="relative flex items-center justify-center text-white" style={{ width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg, #FF1F3D, #CC0020)', boxShadow: '0 0 30px rgba(255,31,61,0.4)' }}>
          <Search size={28} />
        </div>
      </div>

      <h2 className="font-heading font-bold text-text-primary text-lg mb-1 text-center">
        Finding nearest driver{'.'.repeat(dots)}
      </h2>
      <p className="text-xs text-text-muted mb-6 text-center">Usually takes under 60 seconds</p>

      <div className="w-full space-y-3 max-w-xs">
        <ChecklistItem icon={<MapPin size={16} />} label="Your location captured" done />
        <ChecklistItem icon={<Building2 size={16} />} label="Nearest hospital alerted" done />
        <ChecklistItem icon={<Bell size={16} />} label="Notifying nearby drivers" loading />
        <ChecklistItem icon={<ShieldCheck size={16} />} label="Family will be notified" pending />
      </div>

      <button onClick={onCancel} className="no-tap mt-8 text-xs text-red font-bold transition hover:opacity-80">
        Cancel SOS
      </button>
    </div>
  );
}

function ChecklistItem({ icon, label, done, loading, pending }: { icon: React.ReactNode; label: string; done?: boolean; loading?: boolean; pending?: boolean }) {
  const color = done ? '#00E5A0' : loading ? '#F59E0B' : '#445566';
  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center justify-center shrink-0" style={{ width: 32, height: 32, borderRadius: 10, background: `${color}15`, border: `1px solid ${color}30`, color }}>
        {done ? <CheckCircle2 size={16} /> : loading ? <Loader2 size={16} className="animate-spin" /> : icon}
      </div>
      <span className="text-xs" style={{ color: done ? '#F0F6FF' : loading ? '#F0F6FF' : '#445566', fontWeight: done || loading ? 600 : 400 }}>{label}</span>
    </div>
  );
}

// ═══════════════════════════════════════════
// ACTIVE SOS VIEW
// ═══════════════════════════════════════════
function ActiveSosView({ activeSos, stepIdx, onCancel }: {
  activeSos: any;
  stepIdx: number;
  onCancel: () => void;
}) {
  const driverLoc = activeSos.driver_id ? DEFAULT_DRIVER : null;
  const hospital = activeSos.hospital_name ? { name: activeSos.hospital_name, latitude: activeSos.hospital_lat, longitude: activeSos.hospital_lng, address: activeSos.hospital_address } : null;

  return (
    <div className="space-y-4" style={{ animation: 'panelEnter 0.25s ease' }}>
      {/* Driver Found Banner */}
      <div className="rounded-lg px-4 py-3 flex items-center gap-2" style={{ background: 'rgba(0,229,160,0.08)', border: '1px solid rgba(0,229,160,0.25)' }}>
        <CheckCircle2 size={20} className="text-green" />
        <span className="font-heading font-bold text-green text-sm">{activeSos.status === 'COMPLETED' ? 'At Hospital!' : 'Driver Found!'}</span>
      </div>

      {/* Map */}
      <div className="rounded-lg overflow-hidden relative" style={{ border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 4px 24px rgba(0,0,0,0.4), inset 0 0 0 1px rgba(255,255,255,0.05)' }}>
        <SmartMap
          patientLat={activeSos.latitude}
          patientLng={activeSos.longitude}
          driverLat={driverLoc?.[0]}
          driverLng={driverLoc?.[1]}
          hospital={hospital as any}
          height={220}
          isTracking
        />
      </div>

      {/* Driver Card */}
      {activeSos.driver_name && (
        <Card accent="#00E5A0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center text-teal font-bold" style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(0,229,160,0.15)', border: '1px solid rgba(0,229,160,0.2)', fontSize: 18 }}>
                {activeSos.driver_name.charAt(0)}
              </div>
              <div>
                <div className="font-heading font-bold text-text-primary">{activeSos.driver_name}</div>
                <div className="text-xs text-text-muted flex items-center gap-1">
                  <Star size={10} className="text-amber fill-amber" /> 4.8 · 247 trips
                </div>
                <div className="text-xs text-text-secondary">{activeSos.vehicle_type} · {activeSos.vehicle_number}</div>
              </div>
            </div>
            {activeSos.driver_phone && (
              <a href={`tel:${activeSos.driver_phone}`} className="no-tap flex items-center justify-center text-green transition hover:scale-110" style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(16,185,129,0.15)' }}>
                <Phone size={20} />
              </a>
            )}
          </div>
        </Card>
      )}

      {/* Hospital Ready */}
      {activeSos.hospital_name && (
        <div className="rounded-lg px-4 py-3 flex items-center gap-2" style={{ background: 'rgba(14,165,233,0.06)', border: '1px solid rgba(14,165,233,0.2)' }}>
          <Building2 size={16} className="text-blue" />
          <span className="text-xs text-text-secondary">{activeSos.hospital_name} ready</span>
          <CheckCircle2 size={14} className="text-green ml-auto" />
        </div>
      )}

      {/* Progress Tracker */}
      <Card accent="#0EA5E9">
        <SectionLabel>Progress</SectionLabel>
        <div className="space-y-0">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-3 relative">
              {i < STEPS.length - 1 && (
                <div className="absolute left-3 top-7" style={{ width: 2, height: 20, background: i < stepIdx ? '#00E5A0' : 'rgba(255,255,255,0.06)' }} />
              )}
              <div className="rounded-full flex items-center justify-center text-[10px] font-bold transition-all duration-300 shrink-0" style={{
                width: 24, height: 24,
                background: i < stepIdx ? '#00E5A0' : i === stepIdx ? '#FF1F3D' : 'rgba(255,255,255,0.03)',
                border: i <= stepIdx ? `2px solid ${i < stepIdx ? '#00E5A0' : '#FF1F3D'}` : '2px solid rgba(255,255,255,0.06)',
                boxShadow: i < stepIdx ? '0 0 12px rgba(0,229,160,0.5)' : i === stepIdx ? '0 0 12px rgba(255,31,61,0.5)' : 'none',
                color: i < stepIdx ? '#000' : i === stepIdx ? '#fff' : '#445566',
                animation: i === stepIdx ? 'activeStep 1s infinite' : 'none',
              }}>
                {i < stepIdx ? <CheckCircle2 size={14} /> : i + 1}
              </div>
              <span className="text-xs transition-all duration-200" style={{ color: i < stepIdx ? '#00E5A0' : i === stepIdx ? '#F0F6FF' : '#445566', fontWeight: i <= stepIdx ? 700 : 400 }}>{s}</span>
              {i === stepIdx && <Loader2 size={12} className="animate-spin text-teal ml-auto" />}
            </div>
          ))}
        </div>
      </Card>

      {/* Alerts */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-md p-3 flex items-center gap-2" style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)' }}>
          <Bell size={16} className="text-amber" />
          <span className="text-xs text-text-secondary">Hospital notified</span>
        </div>
        <div className="rounded-md p-3 flex items-center gap-2" style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.2)' }}>
          <ShieldCheck size={16} className="text-green" />
          <span className="text-xs text-text-secondary">Family notified</span>
        </div>
      </div>

      {activeSos.status !== 'COMPLETED' && (
        <Button variant="ghost" onClick={onCancel} className="w-full">
          <span className="text-red flex items-center gap-1"><X size={14} /> Cancel Emergency</span>
        </Button>
      )}
    </div>
  );
}

function TriggerMethod({ icon, label, color }: { icon: React.ReactNode; label: string; color: string }) {
  return (
    <div
      className="rounded-md p-3 text-center cursor-pointer transition-all duration-200 hover:translate-y-[-2px] relative overflow-hidden"
      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}
      onMouseEnter={(e) => { e.currentTarget.style.background = `${color}0F`; e.currentTarget.style.borderColor = `${color}33`; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.07)'; }}
    >
      <div className="flex items-center justify-center mx-auto mb-2 transition-all duration-200" style={{ width: 44, height: 44, background: 'rgba(255,255,255,0.05)', borderRadius: 12, color }}>{icon}</div>
      <span className="text-xs font-medium text-text-secondary">{label}</span>
    </div>
  );
}

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md px-3 py-2 transition-all duration-200" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="font-mono uppercase" style={{ fontSize: 8, color: '#445566', letterSpacing: '0.8px', marginBottom: '4px' }}>{label}</div>
      <div className="text-xs font-semibold text-text-primary">{value}</div>
    </div>
  );
}
