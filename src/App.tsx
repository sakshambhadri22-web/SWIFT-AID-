import { useState } from 'react';
import { Activity, Heart, Car, LayoutDashboard, Droplet, BookOpen, LogOut, Building2, Siren, BedDouble, BarChart3, Map, Wallet, FileText, User } from 'lucide-react';
import { useAuth } from './store';
import Login from './pages/Login';
import PatientPanel from './pages/PatientPanel';
import DriverPanel from './pages/DriverPanel';
import HospitalPanel from './pages/HospitalPanel';
import AdminPanel from './pages/AdminPanel';
import GuidePanel from './pages/GuidePanel';
import BloodPanel from './pages/BloodPanel';
import TrackPage from './pages/TrackPage';
import { Loading } from './components/ui';
import type { Role } from './types';

type TabId = 'home' | 'track' | 'payment' | 'blood' | 'guide' | 'profile' | 'navigate' | 'earnings' | 'incoming' | 'beds' | 'log' | 'sos' | 'drivers' | 'hospitals' | 'reports';

interface TabDef { id: TabId; label: string; icon: React.ReactNode }

const ROLE_TABS: Record<Role, TabDef[]> = {
  PATIENT: [
    { id: 'home', label: 'Patient', icon: <Heart size={20} /> },
    { id: 'track', label: 'Track', icon: <Map size={20} /> },
    { id: 'payment', label: 'Payment', icon: <Wallet size={20} /> },
    { id: 'blood', label: 'Blood', icon: <Droplet size={20} /> },
    { id: 'profile', label: 'Profile', icon: <User size={20} /> },
  ],
  DRIVER: [
    { id: 'home', label: 'Dashboard', icon: <Car size={20} /> },
    { id: 'navigate', label: 'Navigate', icon: <Map size={20} /> },
    { id: 'earnings', label: 'Earnings', icon: <Wallet size={20} /> },
    { id: 'guide', label: 'Guide', icon: <BookOpen size={20} /> },
    { id: 'profile', label: 'Profile', icon: <User size={20} /> },
  ],
  HOSPITAL: [
    { id: 'home', label: 'Dashboard', icon: <Building2 size={20} /> },
    { id: 'incoming', label: 'Incoming', icon: <Siren size={20} /> },
    { id: 'beds', label: 'Beds', icon: <BedDouble size={20} /> },
    { id: 'blood', label: 'Blood', icon: <Droplet size={20} /> },
    { id: 'log', label: 'Log', icon: <FileText size={20} /> },
  ],
  DOCTOR: [
    { id: 'home', label: 'Dashboard', icon: <Building2 size={20} /> },
    { id: 'blood', label: 'Blood', icon: <Droplet size={20} /> },
    { id: 'profile', label: 'Profile', icon: <User size={20} /> },
  ],
  ADMIN: [
    { id: 'home', label: 'Overview', icon: <BarChart3 size={20} /> },
    { id: 'sos', label: 'Live SOS', icon: <Siren size={20} /> },
    { id: 'drivers', label: 'Drivers', icon: <Car size={20} /> },
    { id: 'hospitals', label: 'Hospitals', icon: <Building2 size={20} /> },
    { id: 'reports', label: 'Reports', icon: <FileText size={20} /> },
  ],
};

function getTrackCode(): string | null {
  const path = window.location.pathname;
  const match = path.match(/^\/track\/([A-Za-z0-9]+)/);
  return match ? match[1] : null;
}

export default function App() {
  const { user, signOut } = useAuth();
  const [tab, setTab] = useState<TabId>('home');
  const [trackCode] = useState<string | null>(getTrackCode());

  if (trackCode) return <TrackPage code={trackCode} />;

  if (!user) return <Login />;

  const tabs = ROLE_TABS[user.role] || ROLE_TABS.PATIENT;
  const roleHome: Record<Role, React.ReactNode> = {
    PATIENT: <PatientPanel />,
    DRIVER: <DriverPanel />,
    HOSPITAL: <HospitalPanel />,
    DOCTOR: <HospitalPanel />,
    ADMIN: <AdminPanel />,
  };

  const renderContent = () => {
    switch (tab) {
      case 'home':
        return roleHome[user.role];
      case 'guide':
        return <GuidePanel />;
      case 'blood':
        return <BloodPanel />;
      case 'track':
      case 'navigate':
      case 'payment':
      case 'earnings':
      case 'incoming':
      case 'beds':
      case 'log':
      case 'sos':
      case 'drivers':
      case 'hospitals':
      case 'reports':
      case 'profile':
        return roleHome[user.role];
      default:
        return roleHome[user.role];
    }
  };

  return (
    <div className="min-h-screen flex flex-col max-w-md mx-auto relative" style={{ zIndex: 1 }}>
      {/* Topbar */}
      <header
        className="sticky top-0 z-30 flex items-center justify-between px-4 py-3"
        style={{
          background: 'rgba(5,10,20,0.8)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="flex items-center justify-center"
            style={{
              width: 34,
              height: 34,
              background: 'linear-gradient(135deg, #FF1F3D, #CC0020)',
              borderRadius: 10,
              boxShadow: '0 0 20px rgba(255,31,61,0.4), 0 0 40px rgba(255,31,61,0.15)',
            }}
          >
            <Activity size={18} className="text-white" />
          </div>
          <div>
            <div className="font-heading font-extrabold text-white leading-none" style={{ fontSize: 17, letterSpacing: '-0.5px' }}>
              SwiftAid
            </div>
            <div className="text-[10px] text-text-muted leading-none mt-0.5 font-mono uppercase tracking-wider">
              {user.role.toLowerCase()} panel
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full px-2.5 py-1" style={{ background: 'rgba(0,229,160,0.08)', border: '1px solid rgba(0,229,160,0.2)' }}>
            <span className="rounded-full animate-live-pulse" style={{ width: 6, height: 6, background: '#00E5A0' }} />
            <span className="font-mono font-bold text-teal" style={{ fontSize: 9 }}>GPS LIVE</span>
          </div>
          <div className="flex items-center justify-center text-xs font-bold text-white" style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}>
            {user.name.charAt(0)}
          </div>
          <button onClick={signOut} className="no-tap flex items-center justify-center text-text-secondary hover:text-red transition" style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <LogOut size={14} />
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 px-4 py-4" style={{ animation: 'panelEnter 0.25s ease' }}>
        {renderContent()}
      </main>

      {/* Bottom nav */}
      <nav
        className="sticky bottom-0 z-30 flex items-center justify-around px-2 pt-2 pb-4"
        style={{
          background: 'rgba(5,10,20,0.92)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          borderTop: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="no-tap relative flex flex-col items-center gap-1 px-2 py-1.5 transition-all duration-200"
              style={{ borderRadius: 12, background: active ? 'rgba(255,31,61,0.12)' : 'transparent' }}
            >
              <span className="transition-all duration-200" style={{ color: active ? '#FF1F3D' : '#445566', filter: active ? 'drop-shadow(0 0 8px #FF1F3D)' : 'none', transform: active ? 'scale(1.15)' : 'scale(1)' }}>
                {t.icon}
              </span>
              <span className="font-mono font-bold uppercase tracking-wider transition-all duration-200" style={{ fontSize: 8.5, color: active ? '#FF1F3D' : '#445566' }}>
                {t.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
