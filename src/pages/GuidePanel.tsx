import { useState } from 'react';
import { Ambulance, AlertTriangle, ChevronDown, Heart, Car, Droplet, Baby, Brain, Wind, Plus, Check, X } from 'lucide-react';
import { Card, Badge, SectionLabel } from '../components/ui';

const EMERGENCIES = [
  {
    id: 'cardiac',
    icon: <Heart size={18} />,
    title: 'Heart Attack / Cardiac Arrest',
    level: 'CRITICAL',
    levelColor: '#FF1F3D',
    steps: [
      'Call hospital en route — alert cardiac team and prep cath lab',
      'Keep patient calm, seated upright, loosen tight clothing',
      'If conscious, give aspirin (300mg) unless allergic',
      'Monitor pulse and breathing continuously',
      'Be ready to describe symptoms to ER: chest pain, arm pain, sweating',
    ],
    dont: ['Do NOT let patient walk or exert themselves', 'Do NOT give food or water', 'Do NOT delay transport for stabilization'],
  },
  {
    id: 'accident',
    icon: <Car size={18} />,
    title: 'Road Accident / Trauma',
    level: 'CRITICAL',
    levelColor: '#FF1F3D',
    warning: 'Suspect spine injury — do not move patient unnecessarily',
    steps: [
      'Survey scene for safety before approaching',
      'Check responsiveness, airway, breathing, circulation (ABC)',
      'Immobilize neck and spine if spine injury suspected',
      'Control severe bleeding with direct pressure',
      'Transport on a flat surface, keep patient still',
    ],
    dont: ['Do NOT move patient unless in danger', 'Do NOT remove impaled objects', 'Do NOT give food or water'],
  },
  {
    id: 'diabetic',
    icon: <Droplet size={18} />,
    title: 'Diabetic Emergency',
    level: 'HIGH',
    levelColor: '#F59E0B',
    steps: [
      'Check if patient is conscious and can swallow',
      'If conscious, give sugar (glucose tablets, juice, candy)',
      'If unconscious, do NOT give anything by mouth',
      'Transport to hospital, monitor consciousness en route',
    ],
    dont: ['Do NOT give insulin without knowing blood sugar level'],
  },
  {
    id: 'pregnancy',
    icon: <Baby size={18} />,
    title: 'Pregnancy / Labour',
    level: 'HIGH',
    levelColor: '#F59E0B',
    steps: [
      'Keep mother calm and lying on her left side',
      'Time contractions and note their frequency',
      'If delivery is imminent, prepare clean cloths and warm blankets',
      'Transport to nearest hospital with maternity facilities',
    ],
    dont: ['Do NOT push the baby back if crowning', 'Do NOT give pain medication'],
  },
  {
    id: 'stroke',
    icon: <Brain size={18} />,
    title: 'Stroke / Brain Attack',
    level: 'CRITICAL',
    levelColor: '#FF1F3D',
    alert: 'FAST test — Face drooping? Arm weak? Speech slurred? Time to call!',
    steps: [
      'Note the time symptoms first appeared — critical for treatment',
      'Keep patient lying with head slightly elevated',
      'Do not give food, water, or medication',
      'Transport to stroke-ready hospital immediately',
    ],
    dont: ['Do NOT give aspirin (may be hemorrhagic stroke)', 'Do NOT let patient drive themselves'],
  },
  {
    id: 'breathing',
    icon: <Wind size={18} />,
    title: 'Breathing Problem / Asthma',
    level: 'HIGH',
    levelColor: '#F59E0B',
    steps: [
      'Help patient sit upright and lean slightly forward',
      'Assist with their prescribed inhaler if available',
      'Keep them calm — panic worsens breathing',
      'Transport to hospital if no improvement in 10 minutes',
    ],
    dont: ['Do NOT let patient lie flat', 'Do NOT give sedatives'],
  },
];

const MUST_HAVE = ['First aid kit', 'Oxygen mask + cylinder', 'Stretcher', 'Bandages & gauze', 'Antiseptic solution', 'Disposable gloves'];
const GOOD_HAVE = ['BP monitor', 'Glucose meter', 'Splints', 'Thermal blanket', 'Flashlight', 'Resuscitation mask'];

export default function GuidePanel() {
  const [open, setOpen] = useState<string | null>('cardiac');

  return (
    <div className="space-y-3 pb-4" style={{ animation: 'panelEnter 0.25s ease' }}>
      <Card accent="#FF1F3D">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center text-white" style={{ width: 48, height: 48, borderRadius: 12, background: 'linear-gradient(135deg, #FF1F3D, #CC0020)', boxShadow: '0 0 20px rgba(255,31,61,0.3)' }}>
            <Ambulance size={24} />
          </div>
          <div>
            <h2 className="font-heading font-bold text-text-primary">Driver Awareness Guide</h2>
            <p className="text-xs text-text-secondary">Emergency response protocols for ambulance drivers</p>
          </div>
        </div>
      </Card>

      <div className="rounded-lg px-4 py-3 flex items-start gap-2" style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)' }}>
        <AlertTriangle size={16} className="text-amber mt-0.5 shrink-0" />
        <p className="text-xs text-amber">You are the first responder. Your speed and correct actions can save lives. Follow these protocols carefully.</p>
      </div>

      <SectionLabel>Emergency Protocols</SectionLabel>

      {EMERGENCIES.map((e) => (
        <div key={e.id} className="rounded-lg overflow-hidden transition-all duration-300" style={{ background: 'rgba(15,24,40,0.8)', border: '1px solid rgba(255,255,255,0.07)', backdropFilter: 'blur(10px)' }}>
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: `linear-gradient(90deg, ${e.levelColor}, transparent)` }} />
          <button
            onClick={() => setOpen(open === e.id ? null : e.id)}
            className="no-tap w-full flex items-center justify-between p-3.5 transition-all duration-200 hover:bg-white/[0.02]"
          >
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center transition-all duration-200" style={{ width: 36, height: 36, borderRadius: 10, background: `${e.levelColor}22`, color: e.levelColor }}>{e.icon}</div>
              <div className="text-left">
                <div className="text-sm font-semibold text-text-primary">{e.title}</div>
                <Badge color={e.levelColor}>{e.level}</Badge>
              </div>
            </div>
            <ChevronDown size={18} className="text-text-muted transition-transform duration-300" style={{ transform: open === e.id ? 'rotate(180deg)' : 'rotate(0deg)' }} />
          </button>
          {open === e.id && (
            <div className="px-4 pb-4" style={{ animation: 'accordionOpen 0.3s ease' }}>
              {e.alert && (
                <div className="rounded-md px-3 py-2 mb-3 text-xs text-red font-semibold flex items-center gap-2" style={{ background: 'rgba(255,31,61,0.06)', border: '1px solid rgba(255,31,61,0.2)' }}>
                  <AlertTriangle size={12} /> {e.alert}
                </div>
              )}
              {e.warning && (
                <div className="rounded-md px-3 py-2 mb-3 text-xs text-amber flex items-center gap-2" style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)' }}>
                  <AlertTriangle size={12} /> {e.warning}
                </div>
              )}
              <div className="space-y-2 mb-3">
                {e.steps.map((s, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <div className="flex items-center justify-center text-teal text-[10px] font-bold shrink-0 mt-0.5" style={{ width: 22, height: 22, borderRadius: 7, background: 'rgba(0,229,160,0.15)', border: '1px solid rgba(0,229,160,0.2)' }}>{i + 1}</div>
                    <span className="text-xs text-text-secondary">{s}</span>
                  </div>
                ))}
              </div>
              {e.dont && (
                <div className="rounded-md px-3 py-2.5" style={{ background: 'rgba(255,31,61,0.06)', border: '1px solid rgba(255,31,61,0.2)' }}>
                  <div className="font-mono uppercase text-red font-bold mb-1.5" style={{ fontSize: 10, letterSpacing: '0.8px' }}>Do NOT</div>
                  {e.dont.map((d, i) => (
                    <div key={i} className="text-xs text-red flex items-start gap-1.5 mb-0.5" style={{ opacity: 0.85 }}>
                      <X size={12} className="mt-0.5 shrink-0" /> {d}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ))}

      <SectionLabel>Emergency Kit</SectionLabel>

      <Card accent="#FF1F3D">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="font-mono uppercase text-red font-bold mb-2" style={{ fontSize: 10, letterSpacing: '0.8px' }}>Must Have</div>
            <div className="space-y-1.5">
              {MUST_HAVE.map((m) => (
                <div key={m} className="flex items-center gap-1.5 text-xs text-text-secondary"><Check size={12} className="text-red shrink-0" /> {m}</div>
              ))}
            </div>
          </div>
          <div>
            <div className="font-mono uppercase text-teal font-bold mb-2" style={{ fontSize: 10, letterSpacing: '0.8px' }}>Good to Have</div>
            <div className="space-y-1.5">
              {GOOD_HAVE.map((g) => (
                <div key={g} className="flex items-center gap-1.5 text-xs text-text-secondary"><Plus size={12} className="text-teal shrink-0" /> {g}</div>
              ))}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}


