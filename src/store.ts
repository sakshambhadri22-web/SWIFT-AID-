import { create } from 'zustand';
import type { MockUser, MockSosAlert, MockFamilyMember } from './mockData';
import { DEMO_LOGINS, MOCK_USERS, MOCK_FAMILY_MEMBERS } from './mockData';
import type { EmergencyType, SosStatus, Role } from './types';

const SOS_STORAGE_KEY = 'swiftaid_sos_state';

// ── localStorage helpers for cross-tab sync ──
function saveSosToStorage(state: { activeSos: MockSosAlert | null; incomingEmergency: MockSosAlert | null; driverAccepted: boolean; hospitalResponse: 'NONE' | 'CONFIRMED' | 'REDIRECTED' }) {
  try {
    localStorage.setItem(SOS_STORAGE_KEY, JSON.stringify({
      activeSos: state.activeSos,
      incomingEmergency: state.incomingEmergency,
      driverAccepted: state.driverAccepted,
      hospitalResponse: state.hospitalResponse,
    }));
  } catch { /* ignore quota errors */ }
}

function loadSosFromStorage(): { activeSos: MockSosAlert | null; incomingEmergency: MockSosAlert | null; driverAccepted: boolean; hospitalResponse: 'NONE' | 'CONFIRMED' | 'REDIRECTED' } | null {
  try {
    const raw = localStorage.getItem(SOS_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch { return null; }
}

function clearSosFromStorage() {
  try { localStorage.removeItem(SOS_STORAGE_KEY); } catch { /* ignore */ }
}

// ── Auth State ──
interface AuthState {
  user: MockUser | null;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<MockUser | null>;
  signOut: () => void;
  updateProfile: (patch: Partial<MockUser>) => void;
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  loading: false,
  error: null,

  signIn: async (email, password) => {
    set({ error: null });
    const found = DEMO_LOGINS.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password,
    );
    if (!found) {
      const msg = 'Wrong email or password';
      set({ error: msg });
      throw new Error(msg);
    }
    const user = { ...MOCK_USERS[found.role] };
    set({ user });
    return user;
  },

  signOut: () => {
    set({ user: null });
  },

  updateProfile: (patch) => {
    const current = get().user;
    if (!current) return;
    set({ user: { ...current, ...patch } });
  },
}));

// ── Live GPS (driver device) ──
export type GpsStatus = 'searching' | 'active' | 'denied' | 'unavailable' | 'timeout' | 'unsupported';

interface LiveLocationState {
  lat: number | null;
  lng: number | null;
  heading: number | null;
  speed: number | null;
  accuracy: number | null;
  status: GpsStatus;
  setFix: (fix: { lat: number; lng: number; heading: number | null; speed: number | null; accuracy: number }) => void;
  setStatus: (status: GpsStatus) => void;
  reset: () => void;
}

const EMPTY_LOCATION = { lat: null, lng: null, heading: null, speed: null, accuracy: null, status: 'searching' as GpsStatus };

export const useLiveLocation = create<LiveLocationState>((set) => ({
  ...EMPTY_LOCATION,
  setFix: (fix) => set({ ...fix, status: 'active' }),
  setStatus: (status) => set({ status }),
  reset: () => set(EMPTY_LOCATION),
}));

// ── SOS Global State ──
interface SosState {
  activeSos: MockSosAlert | null;
  incomingEmergency: MockSosAlert | null;
  driverAccepted: boolean;
  hospitalResponse: 'NONE' | 'CONFIRMED' | 'REDIRECTED';
  familyMembers: MockFamilyMember[];
  triggerSos: (emergencyType: EmergencyType, patient: MockUser, hospital: any, latitude: number, longitude: number) => MockSosAlert;
  cancelSos: () => void;
  driverAccept: () => void;
  driverReject: () => void;
  hospitalConfirm: () => void;
  hospitalRedirect: () => void;
  completeTrip: () => void;
  syncFromStorage: () => void;
  addFamilyMember: (m: MockFamilyMember) => void;
  removeFamilyMember: (id: string) => void;
}

// Load initial state from localStorage (for cross-tab restore)
const savedState = loadSosFromStorage();

export const useSos = create<SosState>((set, get) => ({
  activeSos: savedState?.activeSos || null,
  incomingEmergency: savedState?.incomingEmergency || null,
  driverAccepted: savedState?.driverAccepted || false,
  hospitalResponse: savedState?.hospitalResponse || 'NONE',
  familyMembers: MOCK_FAMILY_MEMBERS,

  triggerSos: (emergencyType, patient, hospital, latitude, longitude) => {
    const sos: MockSosAlert = {
      id: 'sos_' + Date.now(),
      patient_id: patient.id,
      patient_name: patient.name,
      patient_phone: patient.phone,
      patient_blood_group: patient.blood_group || 'N/A',
      patient_condition: patient.medical_condition || 'None',
      patient_allergy: patient.allergy || 'None',
      driver_id: null,
      driver_name: null,
      driver_phone: null,
      vehicle_type: null,
      vehicle_number: null,
      hospital_id: hospital?.id || 'h1',
      hospital_name: hospital?.name || 'Doon Hospital',
      hospital_address: hospital?.address || 'New Road, Dehradun',
      latitude,
      longitude,
      hospital_lat: hospital?.latitude || 30.3165,
      hospital_lng: hospital?.longitude || 78.0322,
      emergency_type: emergencyType,
      status: 'ACTIVE',
      created_at: new Date().toISOString(),
      fare_amount: 180,
      distance_km: 3.2,
    };
    const newState = { activeSos: sos, incomingEmergency: sos, driverAccepted: false, hospitalResponse: 'NONE' as const };
    set(newState);
    saveSosToStorage(newState);
    return sos;
  },

  cancelSos: () => {
    const newState = { activeSos: null, incomingEmergency: null, driverAccepted: false, hospitalResponse: 'NONE' as const };
    set(newState);
    clearSosFromStorage();
  },

  driverAccept: () => {
    const sos = get().activeSos;
    if (!sos) return;
    const updated: MockSosAlert = {
      ...sos,
      status: 'DRIVER_ASSIGNED' as SosStatus,
      driver_id: 'd1',
      driver_name: MOCK_USERS.DRIVER.name,
      driver_phone: MOCK_USERS.DRIVER.phone,
      vehicle_type: MOCK_USERS.DRIVER.vehicle_type || null,
      vehicle_number: MOCK_USERS.DRIVER.vehicle_number || null,
    };
    const newState = { activeSos: updated, incomingEmergency: null, driverAccepted: true, hospitalResponse: get().hospitalResponse };
    set(newState);
    saveSosToStorage(newState);
  },

  driverReject: () => {
    const newState = { incomingEmergency: null };
    set(newState);
    // Only clear incomingEmergency in storage, keep activeSos so patient stays in searching mode
    const current = get();
    saveSosToStorage({ activeSos: current.activeSos, incomingEmergency: null, driverAccepted: false, hospitalResponse: current.hospitalResponse });
  },

  hospitalConfirm: () => {
    const newState = { hospitalResponse: 'CONFIRMED' as const };
    set(newState);
    const current = get();
    saveSosToStorage({ activeSos: current.activeSos, incomingEmergency: current.incomingEmergency, driverAccepted: current.driverAccepted, hospitalResponse: 'CONFIRMED' });
  },

  hospitalRedirect: () => {
    const newState = { hospitalResponse: 'REDIRECTED' as const };
    set(newState);
    const current = get();
    saveSosToStorage({ activeSos: current.activeSos, incomingEmergency: current.incomingEmergency, driverAccepted: current.driverAccepted, hospitalResponse: 'REDIRECTED' });
  },

  completeTrip: () => {
    const sos = get().activeSos;
    if (!sos) return;
    const updated: MockSosAlert = { ...sos, status: 'COMPLETED' as SosStatus };
    const newState = { activeSos: updated, driverAccepted: false };
    set(newState);
    const current = get();
    saveSosToStorage({ activeSos: updated, incomingEmergency: null, driverAccepted: false, hospitalResponse: current.hospitalResponse });
    // Clear after a delay so the patient can see "Completed" state
    setTimeout(() => {
      set({ activeSos: null, hospitalResponse: 'NONE' });
      clearSosFromStorage();
    }, 5000);
  },

  syncFromStorage: () => {
    const loaded = loadSosFromStorage();
    if (loaded) {
      set(loaded);
    }
  },

  addFamilyMember: (m) => set((s) => ({ familyMembers: [...s.familyMembers, m] })),
  removeFamilyMember: (id) => set((s) => ({ familyMembers: s.familyMembers.filter((m) => m.id !== id) })),
}));

// ── Cross-tab sync: listen for localStorage changes from other tabs ──
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === SOS_STORAGE_KEY) {
      useSos.getState().syncFromStorage();
    }
  });
}
