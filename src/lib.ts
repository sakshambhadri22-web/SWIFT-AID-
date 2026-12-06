export function haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function calcFare(distanceKm: number) {
  const fare = distanceKm * 40 + 40;
  const platformFee = fare * 0.1;
  const driverPayout = fare - platformFee;
  return { fare, platformFee, driverPayout };
}

export function bearingDeg(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = Math.PI / 180;
  const dLng = (bLng - aLng) * toRad;
  const y = Math.sin(dLng) * Math.cos(bLat * toRad);
  const x = Math.cos(aLat * toRad) * Math.sin(bLat * toRad) - Math.sin(aLat * toRad) * Math.cos(bLat * toRad) * Math.cos(dLng);
  return (Math.atan2(y, x) / toRad + 360) % 360;
}

export function calcEta(distanceKm: number): number {
  return Math.max(2, Math.round((distanceKm / 30) * 60));
}

export function fmtTime(s: string): string {
  return new Date(s).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function fmtDate(s: string): string {
  return new Date(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function fmtMoney(n: number): string {
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

export const BLOOD_GROUPS = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];

export const EMERGENCY_TYPES = [
  { value: 'CARDIAC', label: 'Cardiac', color: '#FF2040' },
  { value: 'ACCIDENT', label: 'Accident', color: '#FFB020' },
  { value: 'DIABETIC', label: 'Diabetic', color: '#2B8CFF' },
  { value: 'PREGNANCY', label: 'Pregnancy', color: '#EC4899' },
  { value: 'STROKE', label: 'Stroke', color: '#8B5CF6' },
  { value: 'BREATHING', label: 'Breathing', color: '#00D4A0' },
  { value: 'GENERAL', label: 'General', color: '#64748B' },
];

export function bloodColor(bg: string): string {
  const map: Record<string, string> = {
    'O-': '#FF2040', 'O+': '#FF2040', 'A+': '#2B8CFF', 'A-': '#2B8CFF',
    'B+': '#00D4A0', 'B-': '#00D4A0', 'AB+': '#FFB020', 'AB-': '#FFB020',
  };
  return map[bg] || '#64748B';
}

export function sosStatusColor(s: string): string {
  const map: Record<string, string> = {
    ACTIVE: '#FF2040', DRIVER_ASSIGNED: '#FFB020', IN_TRANSIT: '#2B8CFF',
    DELIVERED: '#00D4A0', COMPLETED: '#22C55E', CANCELLED: '#64748B',
  };
  return map[s] || '#64748B';
}
