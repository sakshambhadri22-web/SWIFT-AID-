import { useState } from 'react';
import {
  Building2, BedDouble, Activity, Droplet, Phone, Plus, Minus, Check, X,
  AlertTriangle, Stethoscope, Heart, Brain, Baby, Radio,
  FileText, ArrowRightCircle,
} from 'lucide-react';
import { useAuth, useSos } from '../store';
import { Card, Badge, Button, EmptyState, SectionLabel } from '../components/ui';
import { bloodColor, sosStatusColor, fmtTime, haversine, calcEta } from '../lib';
import { MOCK_HOSPITALS, MOCK_DOCTORS, MOCK_BLOOD_BANK, MOCK_TRIPS } from '../mockData';
import type { MockSosAlert } from '../mockData';

const EMERGENCY_PREP: Record<string, { icon: React.ReactNode; label: string; color: string; tasks: string[] }> = {
  CARDIAC: { icon: <Heart size={18} />, label: 'Cardiac Emergency', color: '#FF1F3D', tasks: ['Defibrillator ready', '12-Lead ECG machine', 'Aspirin ready', 'Cath lab on standby', 'Cardiologist called'] },
  ACCIDENT: { icon: <AlertTriangle size={18} />, label: 'Trauma Emergency', color: '#F59E0B', tasks: ['Trauma bay cleared', 'Blood bank alerted', 'Orthopedic on call', 'X-ray technician ready'] },
  DIABETIC: { icon: <Droplet size={18} />, label: 'Diabetic Emergency', color: '#0EA5E9', tasks: ['Glucose drip ready', 'Blood glucose meter', 'Endocrinologist informed', 'Insulin inventory checked'] },
  PREGNANCY: { icon: <Baby size={18} />, label: 'Obstetric Emergency', color: '#8B5CF6', tasks: ['Gynecologist called', 'OT on standby', 'Neonatal team alerted', 'Delivery room prepared'] },
  STROKE: { icon: <Brain size={18} />, label: 'Stroke Emergency', color: '#8B5CF6', tasks: ['CT scan ready', 'Neurologist called', 'tPA medication available', 'ICU bed reserved'] },
  BREATHING: { icon: <Activity size={18} />, label: 'Respiratory Emergency', color: '#00E5A0', tasks: ['Oxygen supply checked', 'Ventilator on standby', 'Pulmonologist informed', 'Nebulizer ready'] },
  GENERAL: { icon: <Stethoscope size={18} />, label: 'General Emergency', color: '#64748B', tasks: ['General ward bed ready', 'On-duty doctor informed', 'IV drip prepared', 'Vitals monitor ready'] },
};

const REDIRECT_REASONS = ['No beds available', 'No relevant doctor on duty', 'Equipment unavailable', 'Emergency surgery in OT'];

export default function HospitalPanel() {
  const { user } = useAuth();
  const { activeSos, hospitalConfirm, hospitalRedirect, hospitalResponse } = useSos();
  const [showBedEditor, setShowBedEditor] = useState(false);
  const [bedEdits, setBedEdits] = useState({ beds: 8, icu: 2, ot: true });
  const [redirectState, setRedirectState] = useState<{ sosId: string } | null>(null);
  const [redirectReason, setRedirectReason] = useState(REDIRECT_REASONS[0]);
  const [redirectTarget, setRedirectTarget] = useState('');
  const [prepChecked, setPrepChecked] = useState<Record<string, boolean>>({});

  if (!user) return null;

  const hospital = MOCK_HOSPITALS[0];
  const incoming: MockSosAlert[] = activeSos && activeSos.status !== 'COMPLETED' ? [activeSos] : [];
  const todayLog = MOCK_TRIPS.slice(0, 3).map((t, i) => ({
    id: t.id,
    patient: { name: t.patient_name },
    emergency_type: t.emergency_type,
    status: 'COMPLETED',
    created_at: t.start_time,
    hospital_response: [{ response: 'CONFIRMED' }],
  }));

  const handleSaveBeds = () => {
    setShowBedEditor(false);
  };

  const togglePrep = (key: string) => setPrepChecked((p) => ({ ...p, [key]: !p[key] }));

  return (
    <div className="space-y-4 pb-4" style={{ animation: 'panelEnter 0.25s ease' }}>
      {/* Hospital Header */}
      <Card accent="#0EA5E9">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center text-blue" style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(14,165,233,0.15)', border: '1px solid rgba(14,165,233,0.2)' }}>
              <Building2 size={22} />
            </div>
            <div>
              <div className="font-heading font-bold text-text-primary">{hospital.name}</div>
              <div className="text-xs text-text-muted">Emergency Wing · In-Charge</div>
              <div className="flex items-center gap-2 mt-1">
                <Badge color="#FF1F3D"><Radio size={10} /> LIVE</Badge>
                <Badge color="#00E5A0">24/7 Active</Badge>
              </div>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <InfoCell label="Emergency Beds" value={`${bedEdits.beds}/${hospital.beds_total}`} color="#10B981" />
          <InfoCell label="ICU Beds" value={`${bedEdits.icu}/${hospital.icu_beds_total}`} color="#F59E0B" />
          <InfoCell label="OT Status" value={bedEdits.ot ? 'Available' : 'In Use'} color={bedEdits.ot ? '#10B981' : '#FF1F3D'} />
          <InfoCell label="Blood Bank" value="Stocked" color="#00E5A0" />
        </div>
      </Card>

      {/* Incoming Patients */}
      {incoming.length > 0 ? (
        incoming.map((sos) => {
          const prep = EMERGENCY_PREP[sos.emergency_type] || EMERGENCY_PREP.GENERAL;
          const resp = sos.id === activeSos?.id ? hospitalResponse : 'NONE';
          const driverDist = sos.driver_name ? haversine(sos.latitude, sos.longitude, 30.32, 78.05) : 0;
          const eta = sos.status === 'IN_TRANSIT' ? calcEta(driverDist) : calcEta(haversine(hospital.latitude, hospital.longitude, sos.latitude, sos.longitude));
          return (
            <div key={sos.id} className="rounded-lg p-4 mb-3 relative overflow-hidden" style={{ background: 'rgba(255,31,61,0.05)', border: '1.5px solid rgba(255,31,61,0.25)', animation: 'emergencyPulse 2s infinite', backdropFilter: 'blur(10px)' }}>
              <div className="flex items-center gap-2 mb-3">
                <span className="rounded-full bg-red animate-live-pulse" style={{ width: 8, height: 8 }} />
                <span className="text-sm font-bold text-red">Incoming — ETA {eta} min</span>
                <Badge color={sosStatusColor(sos.status)} className="ml-auto">{sos.status.replace('_', ' ')}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-3">
                <InfoCell label="Patient" value={sos.patient_name} />
                <InfoCell label="Blood" value={sos.patient_blood_group} color={bloodColor(sos.patient_blood_group)} />
                <InfoCell label="Condition" value={sos.patient_condition} />
                <InfoCell label="Allergy" value={sos.patient_allergy} color={sos.patient_allergy !== 'None' ? '#FF1F3D' : undefined} />
              </div>
              <div className="rounded-md p-3 mb-3" style={{ borderColor: `${prep.color}40`, background: `${prep.color}08`, border: `1px solid ${prep.color}40` }}>
                <div className="flex items-center gap-2 mb-2" style={{ color: prep.color }}>
                  {prep.icon}
                  <span className="text-xs font-bold">{prep.label}</span>
                </div>
                <div className="space-y-1">
                  {prep.tasks.map((task) => {
                    const key = `${sos.id}_${task}`;
                    return (
                      <button key={task} onClick={() => togglePrep(key)} className="no-tap w-full flex items-center gap-2 text-[11px] transition-all duration-200">
                        <div className={`flex items-center justify-center transition-all duration-200 ${prepChecked[key] ? 'bg-green text-black' : ''}`} style={{ width: 16, height: 16, borderRadius: 4, border: prepChecked[key] ? '1px solid #10B981' : '1px solid rgba(255,255,255,0.06)' }}>
                          {prepChecked[key] && <Check size={10} />}
                        </div>
                        <span className={prepChecked[key] ? 'text-green' : 'text-text-secondary'} style={{ transition: 'color 0.2s' }}>{task}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="text-[10px] text-text-muted mb-3">
                Driver: {sos.driver_name || 'Unassigned'} {driverDist > 0 && `· ${driverDist.toFixed(1)}km away`}
              </div>
              {resp === 'CONFIRMED' ? (
                <div className="rounded-md px-3 py-2 text-xs text-green text-center font-semibold" style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.2)' }}>Hospital Ready Confirmed</div>
              ) : resp === 'REDIRECTED' ? (
                <div className="rounded-md px-3 py-2 text-xs text-amber text-center font-semibold" style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)' }}>Redirected to another hospital</div>
              ) : redirectState?.sosId === sos.id ? (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-text-secondary">Why can't you accept?</div>
                  {REDIRECT_REASONS.map((r) => (
                    <button key={r} onClick={() => setRedirectReason(r)} className={`no-tap w-full text-left rounded-md px-3 py-2 text-xs transition-all duration-200 ${redirectReason === r ? 'text-amber' : 'text-text-secondary'}`} style={{ border: redirectReason === r ? '1px solid rgba(245,158,11,0.4)' : '1px solid rgba(255,255,255,0.06)', background: redirectReason === r ? 'rgba(245,158,11,0.08)' : 'rgba(255,255,255,0.03)' }}>
                      {redirectReason === r ? '● ' : '○ '}{r}
                    </button>
                  ))}
                  <div>
                    <div className="font-mono uppercase text-text-muted mb-1" style={{ fontSize: 8, letterSpacing: '0.8px' }}>Redirect to</div>
                    <select value={redirectTarget} onChange={(e) => setRedirectTarget(e.target.value)} className="input-field">
                      <option value="">Select hospital…</option>
                      {MOCK_HOSPITALS.filter(h => h.id !== hospital.id).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" onClick={() => setRedirectState(null)} className="flex-1">Cancel</Button>
                    <Button variant="amber" onClick={() => { hospitalRedirect(); setRedirectState(null); }} disabled={!redirectTarget} className="flex-1">
                      <ArrowRightCircle size={14} /> Confirm Redirect
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Button variant="red" onClick={() => setRedirectState({ sosId: sos.id })} className="flex-1"><X size={14} /> Cannot Accept</Button>
                  <Button variant="teal" onClick={() => hospitalConfirm()} className="flex-1"><Check size={14} /> Confirm Ready</Button>
                </div>
              )}
            </div>
          );
        })
      ) : (
        <Card accent="#10B981">
          <div className="py-4 text-center">
            <Activity size={32} className="mx-auto text-text-muted mb-2" />
            <div className="text-sm text-text-secondary">No incoming patients</div>
            <div className="text-xs text-text-muted mt-1">Waiting for emergency alerts…</div>
          </div>
        </Card>
      )}

      {/* Bed Dashboard */}
      <Card accent="#10B981">
        <div className="flex items-center justify-between mb-3">
          <div className="text-xs font-semibold text-text-secondary flex items-center gap-1"><BedDouble size={12} /> Bed Status</div>
          <button onClick={() => setShowBedEditor(!showBedEditor)} className="no-tap text-[10px] text-teal font-bold transition hover:opacity-80">Update</button>
        </div>
        {!showBedEditor ? (
          <div className="space-y-3">
            <BedBar label="Emergency Ward" available={bedEdits.beds} total={hospital.beds_total} color="#10B981" />
            <BedBar label="ICU" available={bedEdits.icu} total={hospital.icu_beds_total} color="#F59E0B" />
            <div className="flex items-center justify-between">
              <span className="text-xs text-text-secondary">OT Status</span>
              <span className={`text-xs font-bold ${bedEdits.ot ? 'text-green' : 'text-red'}`}>{bedEdits.ot ? '● Available' : '● In Use'}</span>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <Stepper label="Emergency Beds" value={bedEdits.beds} max={hospital.beds_total} onChange={(v) => setBedEdits((b) => ({ ...b, beds: v }))} />
            <Stepper label="ICU Beds" value={bedEdits.icu} max={hospital.icu_beds_total} onChange={(v) => setBedEdits((b) => ({ ...b, icu: v }))} />
            <div className="flex items-center justify-between">
              <span className="text-xs text-text-secondary">OT Available</span>
              <button onClick={() => setBedEdits((b) => ({ ...b, ot: !b.ot }))} className="no-tap px-3 py-1 rounded-md text-xs font-bold transition-all duration-200" style={{ background: bedEdits.ot ? 'rgba(16,185,129,0.15)' : 'rgba(255,31,61,0.15)', color: bedEdits.ot ? '#10B981' : '#FF1F3D', border: `1px solid ${bedEdits.ot ? 'rgba(16,185,129,0.3)' : 'rgba(255,31,61,0.3)'}` }}>
                {bedEdits.ot ? 'Available' : 'In Use'}
              </button>
            </div>
            <Button variant="teal" onClick={handleSaveBeds} className="w-full">Save & Notify SwiftAid</Button>
          </div>
        )}
      </Card>

      {/* Doctors on Duty */}
      <Card accent="#0EA5E9">
        <div className="text-xs font-semibold text-text-secondary mb-3 flex items-center gap-1"><Stethoscope size={12} /> Doctors on Duty Today</div>
        {MOCK_DOCTORS.length === 0 ? <EmptyState label="No doctors on duty" /> : (
          <div className="space-y-2">
            {MOCK_DOCTORS.map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-md px-3 py-2.5 transition-all duration-200 hover:bg-white/5" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-center text-blue text-xs font-bold" style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(14,165,233,0.15)' }}>{d.name.charAt(0)}</div>
                  <div>
                    <div className="text-xs font-semibold text-text-primary">{d.name}</div>
                    <div className="text-[10px] text-text-muted">{d.is_on_duty ? 'On Duty' : 'Off Duty'}</div>
                  </div>
                </div>
                <a href={`tel:${d.phone}`} className="no-tap flex items-center justify-center text-green transition hover:scale-110" style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(16,185,129,0.15)' }}><Phone size={12} /></a>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Blood Bank */}
      <Card accent="#FF1F3D">
        <div className="text-xs font-semibold text-text-secondary mb-3 flex items-center gap-1"><Droplet size={12} /> Blood Bank Status</div>
        {MOCK_BLOOD_BANK.length === 0 ? <EmptyState label="No blood stock data" /> : (
          <div className="grid grid-cols-4 gap-2">
            {MOCK_BLOOD_BANK.map((b) => {
              const low = b.units <= 2;
              return (
                <div key={b.blood_group} className="rounded-md px-2 py-2 text-center transition-all duration-200" style={{ background: low ? 'rgba(255,31,61,0.1)' : 'rgba(255,255,255,0.03)', border: low ? '1px solid rgba(255,31,61,0.3)' : '1px solid rgba(255,255,255,0.06)' }}>
                  <div className="font-mono font-bold text-text-secondary" style={{ fontSize: 10 }}>{b.blood_group}</div>
                  <div className="text-sm font-bold" style={{ color: low ? '#FF1F3D' : '#F0F6FF' }}>{b.units}</div>
                  {low && <div className="text-[8px] text-red font-mono">LOW</div>}
                </div>
              );
            })}
          </div>
        )}
        {MOCK_BLOOD_BANK.some((b) => b.units <= 2) && (
          <div className="mt-2 rounded-md px-3 py-2 text-[10px] text-red flex items-center gap-1" style={{ background: 'rgba(255,31,61,0.06)', border: '1px solid rgba(255,31,61,0.2)' }}>
            <AlertTriangle size={12} /> Low stock — nearby donors notified
          </div>
        )}
      </Card>

      {/* Today's Emergency Log */}
      <Card accent="#8B5CF6">
        <div className="text-xs font-semibold text-text-secondary mb-3 flex items-center gap-1"><FileText size={12} /> Today's Emergencies</div>
        {todayLog.length === 0 ? <EmptyState label="No emergencies today" /> : (
          <div className="space-y-2">
            {todayLog.map((log) => {
              const isRedirected = log.hospital_response?.[0]?.response === 'REDIRECTED';
              const isCompleted = log.status === 'COMPLETED';
              return (
                <div key={log.id} className="flex items-start gap-2 rounded-md px-3 py-2.5 transition-all duration-200 hover:bg-white/5" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div className="flex items-center justify-center text-[10px] font-bold transition-all duration-200" style={{ width: 24, height: 24, borderRadius: '50%', background: isRedirected ? 'rgba(245,158,11,0.15)' : isCompleted ? 'rgba(16,185,129,0.15)' : 'rgba(14,165,233,0.15)', color: isRedirected ? '#F59E0B' : isCompleted ? '#10B981' : '#0EA5E9' }}>
                    {isRedirected ? '→' : isCompleted ? '✓' : '•'}
                  </div>
                  <div className="flex-1">
                    <div className="text-xs font-semibold text-text-primary">{log.patient?.name} · {log.emergency_type}</div>
                    <div className="text-[10px] text-text-muted">{fmtTime(log.created_at)}</div>
                    <div className="text-[10px]" style={{ color: isRedirected ? '#F59E0B' : isCompleted ? '#10B981' : '#0EA5E9' }}>
                      {isRedirected ? 'Redirected' : isCompleted ? 'Treated · Stable' : 'In progress'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

function InfoCell({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded-md px-3 py-2 transition-all duration-200" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="font-mono uppercase" style={{ fontSize: 8, color: '#445566', letterSpacing: '0.8px', marginBottom: '4px' }}>{label}</div>
      <div className="text-[12.5px] font-semibold" style={{ color: color || '#F0F6FF' }}>{value}</div>
    </div>
  );
}

function BedBar({ label, available, total, color }: { label: string; available: number; total: number; color: string }) {
  const pct = total > 0 ? (available / total) * 100 : 0;
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-text-secondary">{label} ({total} beds)</span>
        <span className="text-xs font-bold" style={{ color }}>{available}/{total} free</span>
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function Stepper({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-text-secondary">{label}</span>
      <div className="flex items-center gap-2">
        <button onClick={() => onChange(Math.max(0, value - 1))} className="no-tap flex items-center justify-center text-text-secondary transition-all duration-200 hover:bg-white/10" style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}><Minus size={14} /></button>
        <span className="text-sm font-bold text-text-primary w-8 text-center font-heading">{value}</span>
        <button onClick={() => onChange(Math.min(max, value + 1))} className="no-tap flex items-center justify-center text-text-secondary transition-all duration-200 hover:bg-white/10" style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}><Plus size={14} /></button>
      </div>
    </div>
  );
}
