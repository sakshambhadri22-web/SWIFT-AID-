import { useState } from 'react';
import {
  LayoutDashboard, Siren, Car, TrendingUp, CreditCard, Wallet, Plus, FileDown,
  Bell, Users, Activity, AlertTriangle, Check, X, Building2, Ban, ShieldCheck,
} from 'lucide-react';
import { useAuth, useSos } from '../store';
import { Card, Badge, Button, EmptyState, StatPill, SectionLabel } from '../components/ui';
import SmartMap from '../components/SmartMap';
import { fmtMoney, fmtTime, sosStatusColor } from '../lib';
import { MOCK_HOSPITALS, MOCK_TRIPS, MOCK_PATIENTS, MOCK_AUDIT_LOGS, MOCK_ADMIN_DASH } from '../mockData';

type AdminTab = 'overview' | 'sos' | 'drivers' | 'hospitals' | 'reports';

export default function AdminPanel() {
  const { user } = useAuth();
  const { activeSos } = useSos();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [showAddHospital, setShowAddHospital] = useState(false);
  const [alertMsg, setAlertMsg] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [patients, setPatients] = useState(MOCK_PATIENTS);

  if (!user) return null;

  const dash = MOCK_ADMIN_DASH;
  const alerts = activeSos && activeSos.status !== 'COMPLETED' ? [activeSos] : [];

  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const today = new Date().getDay() || 7;
  const weekTrips = weekDays.map((d, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (today - 1 - i));
    const key = date.toISOString().slice(0, 10);
    return { day: d, count: dash.week_trips[key] || 0, isToday: i + 1 === today };
  });
  const maxTrip = Math.max(1, ...weekTrips.map((w) => w.count));
  const totalPayments = (dash.payment_sources.PATIENT || 0) + (dash.payment_sources.INSTITUTIONAL || 0) + (dash.payment_sources.ADMIN_OVERRIDE || 0);

  const TABS: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={14} /> },
    { id: 'sos', label: 'Live SOS', icon: <Siren size={14} /> },
    { id: 'drivers', label: 'Drivers', icon: <Car size={14} /> },
    { id: 'hospitals', label: 'Hospitals', icon: <Building2 size={14} /> },
    { id: 'reports', label: 'Reports', icon: <FileDown size={14} /> },
  ];

  const unblockPatient = (pid: string) => {
    setPatients((prev) => prev.map((p) => p.id === pid ? { ...p, is_blocked: false, block_reason: null, blocked_until: null } : p));
  };
  const blockPatient = (pid: string) => {
    setPatients((prev) => prev.map((p) => p.id === pid ? { ...p, is_blocked: true, block_reason: 'Admin manual block', blocked_until: new Date(Date.now() + 24 * 3600000).toISOString() } : p));
  };

  return (
    <div className="space-y-4 pb-4" style={{ animation: 'panelEnter 0.25s ease' }}>
      {/* Tab Bar */}
      <div className="flex gap-1 rounded-md p-1" style={{ background: 'rgba(15,24,40,0.8)', border: '1px solid rgba(255,255,255,0.06)', backdropFilter: 'blur(10px)' }}>
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button key={t.id} onClick={() => setTab(t.id)} className="no-tap flex-1 flex items-center justify-center gap-1 rounded-sm py-2 text-[10px] font-bold transition-all duration-200" style={{ background: active ? 'rgba(245,158,11,0.12)' : 'transparent', color: active ? '#F59E0B' : '#445566' }}>
              {t.icon} {t.label}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <StatPill label="Active SOS" value={alerts.length} color="#FF1F3D" />
            <StatPill label="Drivers Online" value={dash.online_drivers} color="#00E5A0" />
            <StatPill label="Trips Today" value={dash.trips_today} color="#10B981" />
          </div>

          <Card accent="#FF1F3D">
            <div className="text-xs font-semibold text-text-secondary mb-3 flex items-center gap-1"><Siren size={12} /> Active Emergencies</div>
            {alerts.length === 0 ? <EmptyState label="No active emergencies" /> : (
              <div className="space-y-2">
                {alerts.map((a) => (
                  <div key={a.id} className="flex items-center justify-between rounded-md px-3 py-2.5 transition-all duration-200 hover:bg-white/5" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <div>
                      <div className="text-xs font-semibold text-text-primary">{a.patient_name} · {a.emergency_type}</div>
                      <div className="text-[10px] text-text-muted">{fmtTime(a.created_at)} · {a.driver_name || 'Unassigned'}</div>
                    </div>
                    <Badge color={sosStatusColor(a.status)}>{a.status.replace('_', ' ')}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card accent="#0EA5E9">
            <div className="text-xs font-semibold text-text-secondary mb-3 flex items-center gap-1"><TrendingUp size={12} /> Weekly Trips</div>
            <div className="flex items-end justify-between gap-1.5" style={{ height: 80, padding: '0 4px' }}>
              {weekTrips.map((w) => {
                const isHighest = w.count === maxTrip && w.count > 0;
                return (
                  <div key={w.day} className="flex-1 flex flex-col items-center gap-1">
                    <div className="w-full rounded-t-md transition-all duration-800 cursor-pointer relative" style={{
                      height: `${(w.count / maxTrip) * 80}px`,
                      minHeight: '4px',
                      background: w.isToday ? 'linear-gradient(180deg, rgba(255,31,61,0.8), rgba(255,31,61,0.4))' : isHighest ? 'linear-gradient(180deg, rgba(0,229,160,0.8), rgba(0,229,160,0.4))' : 'rgba(14,165,233,0.35)',
                      transition: 'height 0.8s cubic-bezier(0.4,0,0.2,1), background 0.2s',
                    }} onMouseEnter={(e) => { e.currentTarget.style.filter = 'brightness(1.2)'; }} onMouseLeave={(e) => { e.currentTarget.style.filter = 'none'; }} />
                    <span className="font-mono font-bold" style={{ fontSize: 10, color: w.isToday ? '#FF1F3D' : '#445566' }}>{w.day}</span>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card accent="#8B5CF6">
            <div className="text-xs font-semibold text-text-secondary mb-3 flex items-center gap-1"><CreditCard size={12} /> Payment Sources</div>
            <div className="flex items-center gap-4">
              <DonutChart segments={[
                { value: dash.payment_sources.PATIENT || 0, color: '#0EA5E9' },
                { value: dash.payment_sources.INSTITUTIONAL || 0, color: '#00E5A0' },
                { value: dash.payment_sources.ADMIN_OVERRIDE || 0, color: '#F59E0B' },
              ]} total={totalPayments} />
              <div className="flex-1 space-y-1.5">
                <Legend color="#0EA5E9" label="Patient" value={dash.payment_sources.PATIENT || 0} total={totalPayments} />
                <Legend color="#00E5A0" label="Institutional" value={dash.payment_sources.INSTITUTIONAL || 0} total={totalPayments} />
                <Legend color="#F59E0B" label="Admin Override" value={dash.payment_sources.ADMIN_OVERRIDE || 0} total={totalPayments} />
              </div>
            </div>
          </Card>

          <Card accent="#00E5A0">
            <div className="text-xs font-semibold text-text-secondary mb-3 flex items-center gap-1"><Wallet size={12} /> Revenue</div>
            <div className="grid grid-cols-2 gap-2">
              <InfoCell label="Today" value={fmtMoney(dash.revenue_today)} color="#00E5A0" />
              <InfoCell label="This Month" value={fmtMoney(dash.month_revenue)} color="#0EA5E9" />
              <InfoCell label="Driver Payouts" value={fmtMoney(dash.payouts_today)} color="#F59E0B" />
              <InfoCell label="Platform Fee" value={fmtMoney(dash.platform_fee_today)} color="#FF1F3D" />
              <InfoCell label="Reserve Fund" value={fmtMoney(dash.reserve_fund)} color="#10B981" />
            </div>
          </Card>

          <Card accent="#0EA5E9">
            <div className="text-xs font-semibold text-text-secondary mb-3 flex items-center gap-1"><Car size={12} /> Driver Network</div>
            <div className="grid grid-cols-3 gap-2 mb-3">
              <InfoCell label="Online" value={String(dash.online_drivers)} color="#00E5A0" />
              <InfoCell label="On Trip" value={String(dash.on_trip_drivers)} color="#0EA5E9" />
              <InfoCell label="Offline" value={String(dash.offline_drivers)} color="#445566" />
            </div>
            <div className="h-2 rounded-full overflow-hidden mb-2" style={{ background: 'rgba(255,255,255,0.06)' }}>
              <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(dash.online_drivers / Math.max(1, dash.total_drivers)) * 100}%`, background: 'linear-gradient(90deg, #00E5A0, #00B880)' }} />
            </div>
            <div className="text-[10px] text-text-muted mb-2">Coverage: {Math.round((dash.online_drivers / Math.max(1, dash.total_drivers)) * 100)}%</div>
            <div className="flex flex-wrap gap-1">{dash.cities.map((c: string) => <Badge key={c} color="#0EA5E9">{c}</Badge>)}</div>
          </Card>

          <Card accent="#F59E0B">
            <div className="text-xs font-semibold text-text-secondary mb-3">Quick Actions</div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="ghost" className="text-xs"><AlertTriangle size={12} /> Override Assignment</Button>
              <Button variant="ghost" className="text-xs"><Wallet size={12} /> Manual Payment</Button>
              <Button variant="ghost" onClick={() => setShowAddHospital(true)} className="text-xs"><Plus size={12} /> Add Hospital</Button>
              <Button variant="ghost" className="text-xs"><FileDown size={12} /> Export Report</Button>
            </div>
            <div className="mt-3 flex gap-2">
              <input value={alertMsg} onChange={(e) => setAlertMsg(e.target.value)} placeholder="Alert message to all drivers…" className="input-field flex-1" />
              <Button variant="red" onClick={() => { setAlertMsg(''); }} className="px-3"><Bell size={14} /></Button>
            </div>
          </Card>

          <Card accent="#8B5CF6">
            <div className="text-xs font-semibold text-text-secondary mb-3 flex items-center gap-1"><Activity size={12} /> Audit Logs</div>
            {MOCK_AUDIT_LOGS.length === 0 ? <EmptyState label="No logs yet" /> : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {MOCK_AUDIT_LOGS.slice(0, 15).map((l) => (
                  <div key={l.id} className="flex items-center justify-between text-xs">
                    <span className="text-text-secondary">{l.action.replace(/_/g, ' ')}</span>
                    <span className="text-text-muted font-mono">{fmtTime(l.created_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}

      {/* LIVE SOS */}
      {tab === 'sos' && (
        <>
          <div className="flex items-center gap-2">
            <Siren size={18} className="text-red" />
            <h2 className="font-heading text-lg font-bold text-text-primary">Live SOS Map</h2>
            <Badge color="#FF1F3D"><span className="rounded-full bg-red animate-live-pulse inline-block" style={{ width: 6, height: 6, marginRight: 4 }} /> LIVE</Badge>
          </div>
          <div className="rounded-lg overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.08)' }}>
            <SmartMap
              patientLat={activeSos?.latitude || 30.3165}
              patientLng={activeSos?.longitude || 78.0322}
              driverLat={activeSos?.driver_id ? 30.32 : null}
              driverLng={activeSos?.driver_id ? 78.05 : null}
              hospital={MOCK_HOSPITALS[0] as any}
              height={280}
              isTracking
            />
          </div>
          <Card accent="#FF1F3D">
            <div className="text-xs font-semibold text-text-secondary mb-3">Active SOS ({alerts.length})</div>
            {alerts.length === 0 ? <EmptyState label="No active emergencies" /> : (
              <div className="space-y-2">
                {alerts.map((s) => (
                  <div key={s.id} className="rounded-md px-3 py-2.5 transition-all duration-200 hover:bg-white/5" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-text-primary">{s.patient_name} · {s.emergency_type}</div>
                      <Badge color={sosStatusColor(s.status)}>{s.status.replace('_', ' ')}</Badge>
                    </div>
                    <div className="text-[10px] text-text-muted mt-1">Driver: {s.driver_name || 'Unassigned'} · Hospital: {s.hospital_name || 'TBD'}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card accent="#00E5A0">
            <div className="text-xs font-semibold text-text-secondary mb-3">Online Drivers (1)</div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-full bg-teal" style={{ width: 8, height: 8 }} />
                <span className="text-text-secondary">Suresh Negi</span>
                <span className="text-text-muted ml-auto font-mono">30.320, 78.050</span>
              </div>
            </div>
          </Card>
        </>
      )}

      {/* DRIVERS */}
      {tab === 'drivers' && (
        <>
          <div className="flex items-center gap-2">
            <Car size={18} className="text-teal" />
            <h2 className="font-heading text-lg font-bold text-text-primary">Driver Analytics</h2>
          </div>
          <Card accent="#00E5A0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center text-teal font-bold" style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(0,229,160,0.15)' }}>S</div>
                <div>
                  <div className="text-sm font-semibold text-text-primary">Suresh Negi</div>
                  <div className="text-[10px] text-text-muted">Tata Sumo · UK07AB1234</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-bold text-teal">{fmtMoney(850)}</div>
                <Badge color="#10B981">Online</Badge>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2 mt-3">
              <InfoCell label="Trips" value="247" />
              <InfoCell label="Rating" value="4.8" color="#F59E0B" />
              <InfoCell label="Badge" value="🏆 Legend" color="#F59E0B" />
              <InfoCell label="Earned" value={fmtMoney(18500)} color="#00E5A0" />
            </div>
            <div className="mt-3 pt-3 space-y-2" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              <div className="text-xs font-semibold text-text-secondary">Trip History</div>
              {MOCK_TRIPS.slice(0, 4).map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded-md px-3 py-2 text-xs transition-all duration-200 hover:bg-white/5" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div>
                    <div className="text-text-primary">{t.patient_name}</div>
                    <div className="text-text-muted">{fmtTime(t.start_time)} · {t.hospital_name}</div>
                  </div>
                  <div className="text-teal font-semibold">{fmtMoney(t.fare_amount)}</div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      {/* HOSPITALS */}
      {tab === 'hospitals' && (
        <>
          <div className="flex items-center gap-2">
            <Building2 size={18} className="text-blue" />
            <h2 className="font-heading text-lg font-bold text-text-primary">Hospital Analytics</h2>
          </div>
          {MOCK_HOSPITALS.map((h) => (
            <Card key={h.id} accent="#0EA5E9">
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm font-bold text-text-primary">{h.name}</div>
                <Badge color={h.is_active ? '#10B981' : '#445566'}>{h.is_active ? 'Active' : 'Inactive'}</Badge>
              </div>
              <div className="grid grid-cols-3 gap-2 mb-3">
                <InfoCell label="Beds Free" value={`${h.beds_available}/${h.beds_total}`} color="#10B981" />
                <InfoCell label="ICU Free" value={`${h.icu_beds}/${h.icu_beds_total}`} color="#F59E0B" />
                <InfoCell label="OT" value={h.ot_available ? 'Avail' : 'In Use'} color={h.ot_available ? '#10B981' : '#FF1F3D'} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <InfoCell label="Today" value={String(h.today_count)} color="#0EA5E9" />
                <InfoCell label="Accepted" value={String(h.accepted_count)} color="#10B981" />
                <InfoCell label="Redirected" value={String(h.redirected_count)} color="#F59E0B" />
              </div>
            </Card>
          ))}
        </>
      )}

      {/* REPORTS */}
      {tab === 'reports' && (
        <>
          <div className="flex items-center gap-2">
            <FileDown size={18} className="text-amber" />
            <h2 className="font-heading text-lg font-bold text-text-primary">Patient Analytics & Blacklist</h2>
          </div>

          <Card accent="#FF1F3D">
            <div className="text-xs font-semibold text-text-secondary mb-3 flex items-center gap-1"><Users size={12} /> All Patients</div>
            {patients.length === 0 ? <EmptyState label="No patients" /> : (
              <div className="space-y-2">
                {patients.map((p) => {
                  const status = p.is_blocked ? 'blocked' : p.warning_level >= 3 ? 'warning' : p.warning_level >= 1 ? 'caution' : 'normal';
                  const statusColor = status === 'blocked' ? '#FF1F3D' : status === 'warning' ? '#F59E0B' : status === 'caution' ? '#F59E0B' : '#10B981';
                  const statusLabel = status === 'blocked' ? 'Blocked' : status === 'warning' ? 'Warning' : status === 'caution' ? 'Caution' : 'Normal';
                  return (
                    <div key={p.id} className="rounded-md px-3 py-2.5 transition-all duration-200 hover:bg-white/5" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <button onClick={() => setSelectedPatient(selectedPatient?.id === p.id ? null : p)} className="w-full text-left">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="flex items-center justify-center text-red text-xs font-bold" style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(255,31,61,0.15)' }}>{p.name.charAt(0)}</div>
                            <div>
                              <div className="text-xs font-semibold text-text-primary">{p.name}</div>
                              <div className="text-[10px] text-text-muted">{p.phone}</div>
                            </div>
                          </div>
                          <Badge color={statusColor}>{statusLabel}</Badge>
                        </div>
                        <div className="grid grid-cols-3 gap-2 mt-2">
                          <InfoCell label="SOS" value={String(p.total_sos)} />
                          <InfoCell label="Valid" value={String(p.valid_sos)} color="#10B981" />
                          <InfoCell label="False" value={String(p.false_sos)} color="#FF1F3D" />
                        </div>
                      </button>
                      {selectedPatient?.id === p.id && (
                        <div className="mt-3 pt-3 space-y-2" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                          {p.is_blocked && (
                            <div className="rounded-md px-3 py-2 text-xs text-red" style={{ background: 'rgba(255,31,61,0.06)', border: '1px solid rgba(255,31,61,0.2)' }}>
                              <div className="font-semibold">Blocked: {p.block_reason}</div>
                              {p.blocked_until && <div>Until: {fmtTime(p.blocked_until)}</div>}
                            </div>
                          )}
                          <div className="flex gap-2">
                            {p.is_blocked ? (
                              <Button variant="teal" onClick={() => unblockPatient(p.id)} className="flex-1 text-xs"><ShieldCheck size={12} /> Unblock</Button>
                            ) : (
                              <Button variant="red" onClick={() => blockPatient(p.id)} className="flex-1 text-xs"><Ban size={12} /> Block 24h</Button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card accent="#0EA5E9">
            <div className="text-xs font-semibold text-text-secondary mb-3 flex items-center gap-1"><Activity size={12} /> Complete Trip Log</div>
            {MOCK_TRIPS.length === 0 ? <EmptyState label="No trips yet" /> : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {MOCK_TRIPS.map((t) => (
                  <div key={t.id} className="rounded-md px-3 py-2.5 transition-all duration-200 hover:bg-white/5" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="text-xs font-semibold text-text-primary">{t.patient_name} · {t.emergency_type}</div>
                      <Badge color={t.status === 'COMPLETED' ? '#10B981' : '#64748B'}>{t.status}</Badge>
                    </div>
                    <div className="text-[10px] text-text-muted">Hospital: {t.hospital_name} · {t.distance_km.toFixed(1)}km · {fmtMoney(t.fare_amount)}</div>
                    <div className="text-[10px] text-text-muted font-mono">{fmtTime(t.start_time)}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}

      {showAddHospital && <AddHospitalModal onClose={() => setShowAddHospital(false)} />}
    </div>
  );
}

function DonutChart({ segments, total }: { segments: { value: number; color: string }[]; total: number }) {
  const size = 80, stroke = 12, r = (size - stroke) / 2, circ = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={stroke} />
        {total > 0 && segments.map((s, i) => {
          const len = (s.value / total) * circ;
          const el = <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={stroke} strokeDasharray={`${len} ${circ - len}`} strokeDashoffset={-offset} strokeLinecap="round" />;
          offset += len; return el;
        })}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center font-heading text-sm font-bold text-text-primary">{total}</div>
    </div>
  );
}

function Legend({ color, label, value, total }: { color: string; label: string; value: number; total: number }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="rounded-full" style={{ width: 10, height: 10, background: color }} />
      <span className="text-text-secondary flex-1">{label}</span>
      <span className="text-text-primary font-semibold">{value}</span>
      <span className="text-text-muted font-mono">{pct}%</span>
    </div>
  );
}

function InfoCell({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded-md px-3 py-2 transition-all duration-200" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="font-mono uppercase" style={{ fontSize: 8, color: '#445566', letterSpacing: '0.8px', marginBottom: '4px' }}>{label}</div>
      <div className="text-sm font-bold" style={{ color: color || '#F0F6FF' }}>{value}</div>
    </div>
  );
}

function AddHospitalModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ name: '', address: '', phone: '', beds_total: 10, icu_beds_total: 3, specialties: 'General, Trauma' });
  return (
    <div className="fixed inset-0 flex items-center justify-center px-4 z-50" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }} onClick={onClose}>
      <div className="w-full max-w-sm rounded-lg p-5 max-h-[80vh] overflow-y-auto relative overflow-hidden" style={{ background: 'rgba(15,24,40,0.95)', border: '1px solid rgba(255,255,255,0.06)', backdropFilter: 'blur(20px)' }} onClick={(e) => e.stopPropagation()}>
        <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #0EA5E9, transparent)' }} />
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading font-bold text-text-primary">Add Hospital</h3>
          <button onClick={onClose} className="text-text-muted hover:text-red transition"><X size={18} /></button>
        </div>
        <div className="space-y-3">
          <Input label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
          <Input label="Address" value={form.address} onChange={(v) => setForm({ ...form, address: v })} />
          <Input label="Phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
          <div className="grid grid-cols-2 gap-2">
            <Input label="Total Beds" value={String(form.beds_total)} onChange={(v) => setForm({ ...form, beds_total: parseInt(v) || 0 })} type="number" />
            <Input label="ICU Beds" value={String(form.icu_beds_total)} onChange={(v) => setForm({ ...form, icu_beds_total: parseInt(v) || 0 })} type="number" />
          </div>
          <Input label="Specialties (comma separated)" value={form.specialties} onChange={(v) => setForm({ ...form, specialties: v })} />
          <Button variant="teal" onClick={onClose} disabled={!form.name} className="w-full">Add Hospital</Button>
        </div>
      </div>
    </div>
  );
}

function Input({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <div>
      <label className="font-mono uppercase text-text-muted mb-1 block" style={{ fontSize: 8, letterSpacing: '0.8px' }}>{label}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} className="input-field" />
    </div>
  );
}
