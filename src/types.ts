export type Role = 'PATIENT' | 'DRIVER' | 'DOCTOR' | 'HOSPITAL' | 'ADMIN';
export type EmergencyType = 'CARDIAC' | 'ACCIDENT' | 'DIABETIC' | 'PREGNANCY' | 'STROKE' | 'BREATHING' | 'GENERAL';
export type SosStatus = 'ACTIVE' | 'DRIVER_ASSIGNED' | 'IN_TRANSIT' | 'DELIVERED' | 'COMPLETED' | 'CANCELLED';
export type TripStatus = 'ONGOING' | 'COMPLETED' | 'CANCELLED';
export type PaymentSource = 'PATIENT' | 'INSTITUTIONAL' | 'ADMIN_OVERRIDE';
export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED';

export interface Profile {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  role: Role;
  blood_group: string | null;
  medical_condition: string | null;
  allergy: string | null;
  emergency_contact: string | null;
  fcm_token: string | null;
  false_alarm_count: number;
  warning_level: number;
  is_blocked: boolean;
  blocked_until: string | null;
  block_reason: string | null;
  created_at: string;
}

export interface FamilyMember {
  id: string;
  patient_id: string;
  name: string;
  phone: string;
  whatsapp: string | null;
  relationship: string;
  is_primary: boolean;
  created_at: string;
}

export interface LiveTrackingLink {
  id: string;
  sos_id: string;
  tracking_code: string;
  expires_at: string;
  view_count: number;
  created_at: string;
}

export interface DriverReward {
  id: string;
  driver_id: string;
  reward_type: string;
  amount: number;
  reason: string | null;
  status: string;
  trip_id: string | null;
  created_at: string;
  paid_at: string | null;
}

export interface DriverMilestone {
  id: string;
  driver_id: string;
  milestone: number;
  achieved_at: string;
  reward_amount: number;
  reward_status: string;
}

export interface FalseAlarm {
  id: string;
  patient_id: string;
  sos_id: string;
  detection_method: string;
  reported_by: string;
  created_at: string;
}

export interface Driver {
  id: string;
  vehicle_type: string;
  vehicle_number: string;
  license_number: string;
  is_available: boolean;
  current_lat: number;
  current_lng: number;
  rating: number;
  total_trips: number;
  bank_account: string | null;
  ifsc_code: string | null;
  city: string | null;
  today_earnings: number;
  month_earnings: number;
  profile?: { name: string; phone: string } | null;
}

export interface Hospital {
  id: string;
  name: string;
  address: string;
  phone: string | null;
  latitude: number;
  longitude: number;
  beds_available: number;
  beds_total: number;
  icu_beds: number;
  icu_beds_total: number;
  ot_available: boolean;
  is_active: boolean;
  specialties: string[];
}

export interface HospitalStaff {
  id: string;
  hospital_id: string;
  user_id: string;
  designation: string;
  is_on_duty: boolean;
  profile?: { name: string; phone: string } | null;
  hospital?: Hospital | null;
}

export interface HospitalResponse {
  id: string;
  sos_id: string;
  hospital_id: string;
  response: string;
  reason: string | null;
  redirect_hospital_id: string | null;
  responded_at: string | null;
  created_at: string;
}

export interface SosAlert {
  id: string;
  patient_id: string;
  driver_id: string | null;
  hospital_id: string | null;
  latitude: number;
  longitude: number;
  emergency_type: EmergencyType;
  status: SosStatus;
  notes: string | null;
  created_at: string;
  completed_at: string | null;
  driver_accepted_at?: string | null;
  patient_name?: string | null;
  patient_phone?: string | null;
  patient_blood_group?: string | null;
  patient_condition?: string | null;
  patient_allergy?: string | null;
  hospital_name?: string | null;
  hospital_lat?: number | null;
  hospital_lng?: number | null;
  patient?: Profile | null;
  driver?: { name: string; phone: string } | null;
  hospital?: Hospital | null;
}

export interface Trip {
  id: string;
  sos_id: string;
  driver_id: string;
  patient_id: string;
  hospital_id: string | null;
  start_time: string;
  end_time: string | null;
  distance_km: number | null;
  fare_amount: number;
  platform_fee: number;
  driver_payout: number;
  status: TripStatus;
  patient?: { name: string; phone: string } | null;
  hospital?: { name: string; address: string; latitude: number; longitude: number } | null;
  sos?: { latitude: number; longitude: number } | null;
  payments?: { id: string; status: PaymentStatus }[];
}

export interface Payment {
  id: string;
  trip_id: string;
  amount: number;
  pay_source: PaymentSource;
  razorpay_order_id: string | null;
  status: PaymentStatus;
  created_at: string;
  trip?: { driver?: { name: string } | null; patient?: { name: string } | null; distance_km: number | null } | null;
}

export interface BloodDonor {
  id: string;
  user_id: string;
  blood_group: string;
  city: string;
  last_donated: string | null;
  is_available: boolean;
  notify_me: boolean;
  profile?: { name: string; phone: string; blood_group: string } | null;
}

export interface BloodBankRow {
  id: string;
  hospital_id: string;
  blood_group: string;
  units: number;
  hospital?: { name: string } | null;
}

export interface AuditLog {
  id: string;
  action: string;
  user_id: string | null;
  details: any;
  created_at: string;
  user?: { name: string } | null;
}
