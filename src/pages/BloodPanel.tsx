import { useState } from 'react';
import { Droplet, MapPin, Phone, Plus, X, Check } from 'lucide-react';
import { useAuth } from '../store';
import { Card, Badge, Button, StatPill, SectionLabel, EmptyState } from '../components/ui';
import { BLOOD_GROUPS, bloodColor, fmtDate } from '../lib';
import { MOCK_DONORS, MOCK_BLOOD_BANK } from '../mockData';

export default function BloodPanel() {
  const { user } = useAuth();
  const [donors, setDonors] = useState(MOCK_DONORS);
  const [filterGroup, setFilterGroup] = useState('');
  const [showForm, setShowForm] = useState(false);

  if (!user) return null;

  const bankByGroup: Record<string, number> = {};
  BLOOD_GROUPS.forEach((g) => (bankByGroup[g] = 0));
  MOCK_BLOOD_BANK.forEach((b) => { bankByGroup[b.blood_group] = (bankByGroup[b.blood_group] || 0) + b.units; });

  const filteredDonors = filterGroup ? donors.filter((d) => d.blood_group === filterGroup) : donors;

  return (
    <div className="space-y-3 pb-4" style={{ animation: 'panelEnter 0.25s ease' }}>
      <Card accent="#FF1F3D">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center text-white" style={{ width: 48, height: 48, borderRadius: 12, background: 'linear-gradient(135deg, #FF1F3D, #CC0020)', boxShadow: '0 0 20px rgba(255,31,61,0.3)' }}>
            <Droplet size={24} />
          </div>
          <div>
            <h2 className="font-heading font-bold text-text-primary">Blood Donation</h2>
            <p className="text-xs text-text-secondary">Donate blood, save lives</p>
          </div>
        </div>
      </Card>

      {BLOOD_GROUPS.filter((g) => bankByGroup[g] <= 2).map((g) => (
        <div key={g} className="rounded-lg px-4 py-3 flex items-center gap-3 transition-all duration-200" style={{
          background: bankByGroup[g] <= 1 ? 'rgba(255,31,61,0.06)' : 'rgba(245,158,11,0.06)',
          border: bankByGroup[g] <= 1 ? '1px solid rgba(255,31,61,0.25)' : '1px solid rgba(245,158,11,0.2)',
          animation: bankByGroup[g] <= 1 ? 'emergencyPulse 2s infinite' : 'none',
        }}>
          <Droplet size={20} style={{ color: bankByGroup[g] <= 1 ? '#FF1F3D' : '#F59E0B' }} />
          <div className="flex-1">
            <div className="text-sm font-bold" style={{ color: bankByGroup[g] <= 1 ? '#FF1F3D' : '#F59E0B' }}>{bankByGroup[g] <= 1 ? 'CRITICAL SHORTAGE' : 'LOW STOCK'}</div>
            <div className="text-xs text-text-secondary">{g} blood — only {bankByGroup[g]} unit(s) left</div>
          </div>
          <Badge color={bankByGroup[g] <= 1 ? '#FF1F3D' : '#F59E0B'}>{g}</Badge>
        </div>
      ))}
      {BLOOD_GROUPS.every((g) => bankByGroup[g] > 2) && (
        <div className="rounded-lg px-4 py-3 text-center text-sm text-green flex items-center justify-center gap-2" style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.2)' }}>
          <Check size={16} /> All blood groups well stocked
        </div>
      )}

      <Button variant="red" onClick={() => setShowForm(true)} className="w-full"><Plus size={14} /> Register as Blood Donor</Button>

      <SectionLabel>Blood Bank Status</SectionLabel>

      <div className="grid grid-cols-4 gap-2">
        {BLOOD_GROUPS.map((g) => {
          const units = bankByGroup[g];
          const color = units > 5 ? '#00E5A0' : units > 2 ? '#F59E0B' : '#FF1F3D';
          return (
            <div key={g} className="rounded-lg p-3 text-center transition-all duration-200 hover:scale-105" style={{ background: `${color}15`, border: `1px solid ${color}40` }}>
              <Droplet size={16} className="mx-auto mb-1" style={{ color }} />
              <div className="font-heading font-bold text-sm" style={{ color }}>{g}</div>
              <div className="text-xs text-text-muted">{units} units</div>
            </div>
          );
        })}
      </div>

      <SectionLabel>Nearby Donors</SectionLabel>

      <Card accent="#0EA5E9">
        <div className="flex items-center justify-between mb-3">
          <div className="text-xs font-semibold text-text-secondary">{filteredDonors.length} registered</div>
          <div className="flex gap-1 flex-wrap">
            <button onClick={() => setFilterGroup('')} className="no-tap rounded-full px-2.5 py-1 font-mono font-bold transition-all duration-200" style={{
              fontSize: 9,
              background: !filterGroup ? 'rgba(14,165,233,0.15)' : 'rgba(255,255,255,0.03)',
              border: !filterGroup ? '1px solid rgba(14,165,233,0.3)' : '1px solid rgba(255,255,255,0.06)',
              color: !filterGroup ? '#0EA5E9' : '#445566',
            }}>All</button>
            {BLOOD_GROUPS.slice(0, 4).map((g) => (
              <button key={g} onClick={() => setFilterGroup(g)} className="no-tap rounded-full px-2.5 py-1 font-mono font-bold transition-all duration-200" style={{
                fontSize: 9,
                background: filterGroup === g ? 'rgba(255,31,61,0.15)' : 'rgba(255,255,255,0.03)',
                border: filterGroup === g ? '1px solid rgba(255,31,61,0.3)' : '1px solid rgba(255,255,255,0.06)',
                color: filterGroup === g ? '#FF1F3D' : '#445566',
              }}>{g}</button>
            ))}
          </div>
        </div>
        {filteredDonors.length === 0 ? <EmptyState label="No donors found" /> : (
          <div className="space-y-2">
            {filteredDonors.slice(0, 10).map((d) => {
              const eligible = !d.last_donated || (Date.now() - new Date(d.last_donated).getTime()) > 90 * 86400000;
              return (
                <div key={d.id} className="flex items-center justify-between rounded-lg px-3 py-2.5 transition-all duration-200 hover:bg-white/5" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center text-xs font-bold font-heading" style={{ width: 36, height: 36, borderRadius: 10, background: `${bloodColor(d.blood_group)}22`, color: bloodColor(d.blood_group) }}>{d.blood_group}</div>
                    <div>
                      <div className="text-xs font-semibold text-text-primary">{d.name}</div>
                      <div className="text-[10px] text-text-muted flex items-center gap-1"><MapPin size={9} /> {d.city} · Last: {d.last_donated ? fmtDate(d.last_donated) : 'Never'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge color={eligible ? '#10B981' : '#445566'}>{eligible ? 'Eligible' : 'Waiting'}</Badge>
                    <a href={`tel:${d.phone}`} className="no-tap flex items-center justify-center text-green transition-all duration-200 hover:scale-110" style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(16,185,129,0.15)' }}><Phone size={12} /></a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <SectionLabel>Community Impact</SectionLabel>
      <div className="grid grid-cols-3 gap-2">
        <StatPill label="Donors" value={donors.length} color="#FF1F3D" />
        <StatPill label="Lives Saved" value={18} color="#10B981" />
        <StatPill label="Donations" value={42} color="#0EA5E9" />
      </div>

      {showForm && <DonorForm onClose={() => setShowForm(false)} onDone={() => setShowForm(false)} />}
    </div>
  );
}

function DonorForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { user } = useAuth();
  const [bloodGroup, setBloodGroup] = useState(user?.blood_group || 'O+');
  const [city, setCity] = useState('Dehradun');
  const [lastDonated, setLastDonated] = useState('');
  const [phone, setPhone] = useState(user?.phone || '');
  const [notifyMe, setNotifyMe] = useState(true);

  return (
    <div className="fixed inset-0 flex items-center justify-center px-4 z-50" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }} onClick={onClose}>
      <div className="w-full max-w-sm rounded-lg p-5 max-h-[85vh] overflow-y-auto relative overflow-hidden" style={{ background: 'rgba(15,24,40,0.95)', border: '1px solid rgba(255,255,255,0.06)', backdropFilter: 'blur(20px)' }} onClick={(e) => e.stopPropagation()}>
        <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #FF1F3D, transparent)' }} />
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading font-bold text-text-primary">Register as Donor</h3>
          <button onClick={onClose} className="text-text-muted hover:text-red transition"><X size={18} /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="font-mono uppercase text-text-muted mb-1.5 block" style={{ fontSize: 8, letterSpacing: '0.8px' }}>Blood Group</label>
            <div className="grid grid-cols-4 gap-1.5">
              {BLOOD_GROUPS.map((g) => (
                <button key={g} onClick={() => setBloodGroup(g)} className="no-tap rounded-lg py-2 font-heading font-bold text-sm transition-all duration-200" style={{
                  background: bloodGroup === g ? 'rgba(255,31,61,0.08)' : 'rgba(255,255,255,0.03)',
                  border: bloodGroup === g ? '1.5px solid #FF1F3D' : '1.5px solid rgba(255,255,255,0.08)',
                  color: bloodGroup === g ? '#FF1F3D' : '#8899BB',
                  boxShadow: bloodGroup === g ? '0 0 16px rgba(255,31,61,0.15)' : 'none',
                  transform: bloodGroup === g ? 'scale(1.03)' : 'scale(1)',
                }}>{g}</button>
              ))}
            </div>
          </div>
          <Input label="City" value={city} onChange={setCity} />
          <Input label="Contact Number" value={phone} onChange={setPhone} />
          <div>
            <label className="font-mono uppercase text-text-muted mb-1 block" style={{ fontSize: 8, letterSpacing: '0.8px' }}>Last Donation Date (optional)</label>
            <input type="date" value={lastDonated} onChange={(e) => setLastDonated(e.target.value)} className="input-field" />
          </div>
          <button onClick={() => setNotifyMe(!notifyMe)} className="no-tap flex items-center gap-2 w-full">
            <div className="relative transition-all duration-300" style={{
              width: 46, height: 26, borderRadius: 13,
              background: notifyMe ? 'linear-gradient(135deg, #00E5A0, #00B880)' : 'rgba(255,255,255,0.1)',
              border: notifyMe ? '1px solid #00E5A0' : '1px solid rgba(255,255,255,0.1)',
              boxShadow: notifyMe ? '0 0 12px rgba(0,229,160,0.4)' : 'none',
            }}>
              <div className="absolute top-0.5 rounded-full transition-all duration-300" style={{
                width: 20, height: 20,
                background: notifyMe ? '#000' : '#fff',
                boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
                transform: notifyMe ? 'translateX(20px)' : 'translateX(2px)',
              }} />
            </div>
            <span className="text-xs text-text-secondary">Notify me for urgent needs</span>
          </button>
          <Button variant="red" onClick={onDone} disabled={!city} className="w-full">Register as Donor</Button>
        </div>
      </div>
    </div>
  );
}

function Input({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="font-mono uppercase text-text-muted mb-1 block" style={{ fontSize: 8, letterSpacing: '0.8px' }}>{label}</label>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="input-field" />
    </div>
  );
}
