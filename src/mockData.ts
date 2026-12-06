import type { Role, EmergencyType, SosStatus } from './types';

export interface MockUser {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: Role;
  blood_group?: string;
  medical_condition?: string;
  allergy?: string;
  emergency_contact?: string;
  // driver
  vehicle_type?: string;
  vehicle_number?: string;
  license_number?: string;
  rating?: number;
  total_trips?: number;
  today_earnings?: number;
  month_earnings?: number;
  is_available?: boolean;
  current_lat?: number;
  current_lng?: number;
  // hospital
  beds_available?: number;
  beds_total?: number;
  icu_beds?: number;
  icu_beds_total?: number;
  ot_available?: boolean;
  specialties?: string[];
  address?: string;
  latitude?: number;
  longitude?: number;
}

export const DEMO_LOGINS: { email: string; password: string; role: Role }[] = [
  { email: 'ramesh@swiftaid.in', password: 'patient123', role: 'PATIENT' },
  { email: 'suresh@swiftaid.in', password: 'driver123', role: 'DRIVER' },
  { email: 'hospital@swiftaid.in', password: 'hospital123', role: 'HOSPITAL' },
  { email: 'admin@swiftaid.in', password: 'admin123', role: 'ADMIN' },
];

export const MOCK_USERS: Record<Role, MockUser> = {
  PATIENT: {
    id: 'p1',
    name: 'Ramesh Kumar',
    phone: '9876543210',
    email: 'ramesh@swiftaid.in',
    role: 'PATIENT',
    blood_group: 'B+',
    medical_condition: 'Diabetic',
    allergy: 'Penicillin',
    emergency_contact: '9876543210',
  },
  DRIVER: {
    id: 'd1',
    name: 'Suresh Negi',
    phone: '9800112345',
    email: 'suresh@swiftaid.in',
    role: 'DRIVER',
    vehicle_type: 'Tata Sumo',
    vehicle_number: 'UK07AB1234',
    license_number: 'UK0120230001',
    rating: 4.8,
    total_trips: 247,
    today_earnings: 850,
    month_earnings: 18500,
    is_available: true,
    current_lat: 30.3165,
    current_lng: 78.0322,
  },
  HOSPITAL: {
    id: 'h1',
    name: 'Doon Hospital',
    phone: '0135-2714488',
    email: 'hospital@swiftaid.in',
    role: 'HOSPITAL',
    beds_available: 8,
    beds_total: 20,
    icu_beds: 2,
    icu_beds_total: 6,
    ot_available: true,
    specialties: ['General', 'Trauma', 'Cardiac'],
    address: 'New Road, Dehradun',
    latitude: 30.3165,
    longitude: 78.0322,
  },
  DOCTOR: {
    id: 'h1',
    name: 'Doon Hospital',
    phone: '0135-2714488',
    email: 'hospital@swiftaid.in',
    role: 'HOSPITAL',
    beds_available: 8,
    beds_total: 20,
    icu_beds: 2,
    icu_beds_total: 6,
    ot_available: true,
    specialties: ['General', 'Trauma', 'Cardiac'],
    address: 'New Road, Dehradun',
    latitude: 30.3165,
    longitude: 78.0322,
  },
  ADMIN: {
    id: 'a1',
    name: 'Admin User',
    phone: '9999999999',
    email: 'admin@swiftaid.in',
    role: 'ADMIN',
  },
};

export interface MockHospital {
  id: string;
  name: string;
  address: string;
  phone: string;
  latitude: number;
  longitude: number;
  beds_available: number;
  beds_total: number;
  icu_beds: number;
  icu_beds_total: number;
  ot_available: boolean;
  is_active: boolean;
  specialties: string[];
  today_count: number;
  accepted_count: number;
  redirected_count: number;
}

export const MOCK_HOSPITALS: MockHospital[] = [
  {
    id: 'h1',
    name: 'Doon Hospital',
    address: 'New Road, Dehradun',
    phone: '0135-2714488',
    latitude: 30.34,
    longitude: 78.055,
    beds_available: 8,
    beds_total: 20,
    icu_beds: 2,
    icu_beds_total: 6,
    ot_available: true,
    is_active: true,
    specialties: ['General', 'Trauma', 'Cardiac'],
    today_count: 5,
    accepted_count: 4,
    redirected_count: 1,
  },
  {
    id: 'h2',
    name: 'AIIMS Rishikesh',
    address: 'Virbhadra Marg, Rishikesh',
    phone: '0135-2462941',
    latitude: 30.1158,
    longitude: 78.205,
    beds_available: 12,
    beds_total: 30,
    icu_beds: 6,
    icu_beds_total: 10,
    ot_available: true,
    is_active: true,
    specialties: ['General', 'Trauma', 'Cardiac', 'Neuro', 'Ortho'],
    today_count: 8,
    accepted_count: 7,
    redirected_count: 1,
  },
];

export interface MockTrip {
  id: string;
  patient_name: string;
  patient_phone: string;
  hospital_name: string;
  distance_km: number;
  fare_amount: number;
  driver_payout: number;
  status: 'COMPLETED' | 'CANCELLED' | 'ONGOING';
  start_time: string;
  emergency_type: string;
}

export const MOCK_TRIPS: MockTrip[] = [
  {
    id: 't1',
    patient_name: 'Ramesh Kumar',
    patient_phone: '9876543210',
    hospital_name: 'Doon Hospital',
    distance_km: 3.2,
    fare_amount: 180,
    driver_payout: 162,
    status: 'COMPLETED',
    start_time: new Date(Date.now() - 2 * 3600000).toISOString(),
    emergency_type: 'DIABETIC',
  },
  {
    id: 't2',
    patient_name: 'Priya Singh',
    patient_phone: '9876543211',
    hospital_name: 'AIIMS Rishikesh',
    distance_km: 5.8,
    fare_amount: 320,
    driver_payout: 288,
    status: 'COMPLETED',
    start_time: new Date(Date.now() - 5 * 3600000).toISOString(),
    emergency_type: 'PREGNANCY',
  },
  {
    id: 't3',
    patient_name: 'Mohan Lal',
    patient_phone: '9876543212',
    hospital_name: 'Doon Hospital',
    distance_km: 2.1,
    fare_amount: 140,
    driver_payout: 126,
    status: 'COMPLETED',
    start_time: new Date(Date.now() - 26 * 3600000).toISOString(),
    emergency_type: 'ACCIDENT',
  },
  {
    id: 't4',
    patient_name: 'Anita Verma',
    patient_phone: '9876543213',
    hospital_name: 'AIIMS Rishikesh',
    distance_km: 4.5,
    fare_amount: 240,
    driver_payout: 216,
    status: 'COMPLETED',
    start_time: new Date(Date.now() - 28 * 3600000).toISOString(),
    emergency_type: 'CARDIAC',
  },
];

export interface MockBloodDonor {
  id: string;
  name: string;
  blood_group: string;
  city: string;
  phone: string;
  last_donated: string | null;
  is_available: boolean;
}

export const MOCK_DONORS: MockBloodDonor[] = [
  { id: 'bd1', name: 'Amit Kumar', blood_group: 'O+', city: 'Dehradun', phone: '9876512340', last_donated: null, is_available: true },
  { id: 'bd2', name: 'Sunita Devi', blood_group: 'B+', city: 'Dehradun', phone: '9876512341', last_donated: new Date(Date.now() - 100 * 86400000).toISOString(), is_available: true },
  { id: 'bd3', name: 'Rajesh Singh', blood_group: 'A+', city: 'Rishikesh', phone: '9876512342', last_donated: null, is_available: true },
  { id: 'bd4', name: 'Kavita Rani', blood_group: 'O-', city: 'Dehradun', phone: '9876512343', last_donated: new Date(Date.now() - 30 * 86400000).toISOString(), is_available: false },
  { id: 'bd5', name: 'Deepak Negi', blood_group: 'AB+', city: 'Haridwar', phone: '9876512344', last_donated: null, is_available: true },
  { id: 'bd6', name: 'Meena Joshi', blood_group: 'A-', city: 'Dehradun', phone: '9876512345', last_donated: new Date(Date.now() - 120 * 86400000).toISOString(), is_available: true },
];

export const MOCK_BLOOD_BANK: { blood_group: string; units: number }[] = [
  { blood_group: 'O+', units: 8 },
  { blood_group: 'O-', units: 1 },
  { blood_group: 'A+', units: 6 },
  { blood_group: 'A-', units: 2 },
  { blood_group: 'B+', units: 5 },
  { blood_group: 'B-', units: 0 },
  { blood_group: 'AB+', units: 4 },
  { blood_group: 'AB-', units: 1 },
];

export interface MockDoctor {
  id: string;
  name: string;
  designation: string;
  phone: string;
  is_on_duty: boolean;
}

export const MOCK_DOCTORS: MockDoctor[] = [
  { id: 'doc1', name: 'Dr. Anita Sharma', designation: 'Emergency', phone: '9800223344', is_on_duty: true },
  { id: 'doc2', name: 'Dr. Rajeev Nautiyal', designation: 'Cardiologist', phone: '9800223345', is_on_duty: true },
  { id: 'doc3', name: 'Dr. Priya Rawat', designation: 'General', phone: '9800223346', is_on_duty: false },
];

export interface MockSosAlert {
  id: string;
  patient_id: string;
  patient_name: string;
  patient_phone: string;
  patient_blood_group: string;
  patient_condition: string;
  patient_allergy: string;
  driver_id: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_type: string | null;
  vehicle_number: string | null;
  hospital_id: string | null;
  hospital_name: string | null;
  hospital_address: string | null;
  latitude: number;
  longitude: number;
  hospital_lat: number | null;
  hospital_lng: number | null;
  emergency_type: EmergencyType;
  status: SosStatus;
  created_at: string;
  fare_amount: number;
  distance_km: number;
}

export interface MockFamilyMember {
  id: string;
  name: string;
  phone: string;
  whatsapp: string;
  relationship: string;
  is_primary: boolean;
}

export const MOCK_FAMILY_MEMBERS: MockFamilyMember[] = [
  { id: 'fm1', name: 'Sunita Kumar', phone: '9876543220', whatsapp: '9876543220', relationship: 'Wife', is_primary: true },
  { id: 'fm2', name: 'Rahul Kumar', phone: '9876543221', whatsapp: '9876543221', relationship: 'Son', is_primary: false },
];

export const MOCK_PATIENTS = [
  { id: 'p1', name: 'Ramesh Kumar', phone: '9876543210', blood_group: 'B+', total_sos: 3, valid_sos: 3, false_sos: 0, warning_level: 0, is_blocked: false, block_reason: null, blocked_until: null },
  { id: 'p2', name: 'Priya Singh', phone: '9876543211', blood_group: 'O+', total_sos: 1, valid_sos: 1, false_sos: 0, warning_level: 0, is_blocked: false, block_reason: null, blocked_until: null },
  { id: 'p3', name: 'Mohan Lal', phone: '9876543212', blood_group: 'A+', total_sos: 5, valid_sos: 4, false_sos: 1, warning_level: 1, is_blocked: false, block_reason: null, blocked_until: null },
  { id: 'p4', name: 'Anita Verma', phone: '9876543213', blood_group: 'AB+', total_sos: 8, valid_sos: 5, false_sos: 3, warning_level: 3, is_blocked: true, block_reason: 'Multiple false emergencies', blocked_until: new Date(Date.now() + 24 * 3600000).toISOString() },
];

export const MOCK_AUDIT_LOGS = [
  { id: 'al1', action: 'SOS_TRIGGERED', created_at: new Date(Date.now() - 2 * 3600000).toISOString() },
  { id: 'al2', action: 'DRIVER_ASSIGNED', created_at: new Date(Date.now() - 2 * 3600000 + 60000).toISOString() },
  { id: 'al3', action: 'TRIP_COMPLETED', created_at: new Date(Date.now() - 1.5 * 3600000).toISOString() },
  { id: 'al4', action: 'HOSPITAL_NOTIFIED', created_at: new Date(Date.now() - 2 * 3600000 + 30000).toISOString() },
  { id: 'al5', action: 'ADMIN_ALERT_SENT', created_at: new Date(Date.now() - 6 * 3600000).toISOString() },
];

export const MOCK_ADMIN_DASH = {
  active_sos: 0,
  online_drivers: 1,
  on_trip_drivers: 0,
  offline_drivers: 1,
  total_drivers: 2,
  trips_today: 3,
  revenue_today: 740,
  month_revenue: 18500,
  payouts_today: 666,
  platform_fee_today: 74,
  reserve_fund: 5000,
  payment_sources: { PATIENT: 500, INSTITUTIONAL: 200, ADMIN_OVERRIDE: 40 },
  week_trips: {} as Record<string, number>,
  cities: ['Dehradun', 'Rishikesh', 'Haridwar'],
};

// Populate week_trips
const wd = MOCK_ADMIN_DASH.week_trips;
for (let i = 0; i < 7; i++) {
  const d = new Date();
  d.setDate(d.getDate() - i);
  wd[d.toISOString().slice(0, 10)] = Math.floor(Math.random() * 5) + 1;
}
