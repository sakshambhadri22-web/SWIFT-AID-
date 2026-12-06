import { useState } from 'react';
import { Activity, Phone, Lock, User, AlertCircle, Loader2, Shield, Heart, Car, Building2 } from 'lucide-react';
import { useAuth } from '../store';

const QUICK_LOGINS: { role: 'PATIENT' | 'DRIVER' | 'HOSPITAL' | 'ADMIN'; label: string; email: string; password: string; icon: React.ReactNode; color: string }[] = [
  { role: 'PATIENT', label: 'Patient', email: 'ramesh@swiftaid.in', password: 'patient123', icon: <Heart size={22} />, color: '#FF1F3D' },
  { role: 'DRIVER', label: 'Driver', email: 'suresh@swiftaid.in', password: 'driver123', icon: <Car size={22} />, color: '#00E5A0' },
  { role: 'HOSPITAL', label: 'Hospital', email: 'hospital@swiftaid.in', password: 'hospital123', icon: <Building2 size={22} />, color: '#0EA5E9' },
  { role: 'ADMIN', label: 'Admin', email: 'admin@swiftaid.in', password: 'admin123', icon: <Shield size={22} />, color: '#F59E0B' },
];

export default function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const doLogin = async (em: string, pw: string) => {
    setLoading(true);
    setError('');
    try {
      await signIn(em, pw);
    } catch (e: any) {
      setError(e.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = (ql: typeof QUICK_LOGINS[number]) => {
    setEmail(ql.email);
    setPassword(ql.password);
    doLogin(ql.email, ql.password);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-5 py-8 relative" style={{ zIndex: 1 }}>
      <div className="w-full max-w-sm" style={{ animation: 'panelEnter 0.3s ease' }}>
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div
            className="flex items-center justify-center mb-4"
            style={{
              width: 64,
              height: 64,
              background: 'linear-gradient(135deg, #FF1F3D, #CC0020)',
              borderRadius: 18,
              boxShadow: '0 0 30px rgba(255,31,61,0.4), 0 0 60px rgba(255,31,61,0.15)',
            }}
          >
            <Activity size={32} className="text-white" />
          </div>
          <h1 className="font-heading font-extrabold text-white" style={{ fontSize: 28, letterSpacing: '-0.5px' }}>
            SwiftAid
          </h1>
          <p className="text-xs text-text-secondary mt-1 font-mono uppercase tracking-wider">
            Emergency Medical Response
          </p>
        </div>

        {/* Quick login buttons */}
        <div className="rounded-lg p-4 mb-4" style={{ background: 'rgba(15,24,40,0.6)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div className="section-label" style={{ margin: '0 0 12px' }}>Quick Demo Login</div>
          <div className="grid grid-cols-2 gap-2.5">
            {QUICK_LOGINS.map((ql) => (
              <button
                key={ql.role}
                onClick={() => quickLogin(ql)}
                disabled={loading}
                className="no-tap rounded-lg p-3 flex flex-col items-center gap-1.5 transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] disabled:opacity-50"
                style={{ background: `${ql.color}12`, border: `1px solid ${ql.color}30` }}
              >
                <span style={{ color: ql.color, filter: `drop-shadow(0 0 8px ${ql.color}40)` }}>{ql.icon}</span>
                <span className="text-xs font-bold" style={{ color: ql.color }}>{ql.label}</span>
                <span className="text-[9px] text-text-muted font-mono uppercase tracking-wider">1-Click Login</span>
              </button>
            ))}
          </div>
        </div>

        {/* Divider */}
        <div className="flex items-center gap-3 mb-4">
          <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.08)' }} />
          <span className="text-[10px] text-text-muted font-mono uppercase tracking-wider">or manual</span>
          <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.08)' }} />
        </div>

        {/* Manual login */}
        <div className="relative overflow-hidden rounded-lg p-5" style={{ background: 'rgba(15,24,40,0.8)', backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #FF1F3D, transparent)' }} />

          <div className="space-y-3">
            <div className="flex items-center gap-2 input-field">
              <User size={15} className="text-text-muted" />
              <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="flex-1 bg-transparent text-sm outline-none" style={{ color: '#F0F6FF' }} />
            </div>
            <div className="flex items-center gap-2 input-field">
              <Lock size={15} className="text-text-muted" />
              <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="flex-1 bg-transparent text-sm outline-none" style={{ color: '#F0F6FF' }} />
            </div>
          </div>

          {error && (
            <div className="mt-3 flex items-center gap-2 rounded-md px-3 py-2 text-xs" style={{ background: 'rgba(255,31,61,0.06)', border: '1px solid rgba(255,31,61,0.2)', color: '#FF1F3D' }}>
              <AlertCircle size={14} /> {error}
            </div>
          )}

          <button
            onClick={() => doLogin(email, password)}
            disabled={loading || !email || !password}
            className="no-tap mt-4 w-full rounded-md font-heading text-sm font-bold text-white transition-all duration-150 disabled:opacity-50 flex items-center justify-center gap-2"
            style={{ background: 'linear-gradient(135deg, #FF1F3D, #CC0020)', boxShadow: '0 4px 20px rgba(255,31,61,0.3)', padding: '14px 20px' }}
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            Sign In
          </button>
        </div>

        <p className="text-center text-[10px] text-text-muted mt-4 font-mono uppercase tracking-wider">
          SwiftAid Demo · All roles available
        </p>
      </div>
    </div>
  );
}
