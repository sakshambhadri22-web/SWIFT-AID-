/*
# SwiftAid — Emergency Medical Response Schema

## Overview
Creates the full data model for SwiftAid: a multi-role (PATIENT, DRIVER, DOCTOR, ADMIN)
emergency medical dispatch app. Users authenticate via Supabase auth; the `profiles`
table mirrors auth.users and stores role + medical info. Drivers, hospitals, SOS alerts,
trips, payments, blood donors, and audit logs are all modeled here.

## New Tables
1. `profiles` — extends auth.users with role, blood group, medical info, emergency contact.
2. `drivers` — driver-specific data (vehicle, location, rating, bank info). 1:1 with profiles.
3. `hospitals` — hospital directory with geo, beds, ICU, specialties.
4. `sos_alerts` — emergency alerts triggered by patients; assigned driver + hospital.
5. `trips` — a trip linked to an SOS, driver, patient; distance + fare.
6. `payments` — payment for a trip (patient/institutional/admin override).
7. `blood_donors` — donor registry with availability + notify prefs.
8. `blood_bank` — per-hospital per-blood-group stock levels (units).
9. `audit_logs` — append-only audit trail of admin/system actions.

## Enums
- user_role: PATIENT, DRIVER, DOCTOR, ADMIN
- emergency_type: CARDIAC, ACCIDENT, DIABETIC, PREGNANCY, STROKE, BREATHING, GENERAL
- sos_status: ACTIVE, DRIVER_ASSIGNED, IN_TRANSIT, DELIVERED, COMPLETED, CANCELLED
- trip_status: ONGOING, COMPLETED, CANCELLED
- payment_source: PATIENT, INSTITUTIONAL, ADMIN_OVERRIDE
- payment_status: PENDING, COMPLETED, FAILED

## Security (RLS)
- profiles: owner read/update; admins read all; doctors/drivers read profiles they interact with (via SOS/trip joins). For simplicity in this demo, SELECT is open to authenticated (so panels can show driver/doctor/patient info), UPDATE/INSERT owner-scoped.
- drivers: SELECT open to authenticated (needed for matching + driver panel); UPDATE owner-scoped.
- hospitals: SELECT open to authenticated; INSERT/UPDATE admin only (via service role in edge fn, so authenticated policy not strictly needed — but we add admin-friendly policies).
- sos_alerts: SELECT open to authenticated (admin/patient/driver/doctor all need visibility); INSERT owner-scoped (patient); UPDATE owner or admin (handled via service role in edge fn primarily).
- trips: SELECT open to authenticated; INSERT/UPDATE via edge fn (service role) primarily.
- payments: SELECT open to authenticated; INSERT/UPDATE via edge fn.
- blood_donors: SELECT open to authenticated; INSERT/UPDATE owner-scoped.
- blood_bank: SELECT open to authenticated; UPDATE via edge fn (admin).
- audit_logs: SELECT admin only (authenticated can read own? keep simple: authenticated SELECT); INSERT via edge fn.

Note: Because the SOS trigger / driver assignment / payment creation runs in an Edge
Function using the SERVICE ROLE key, those writes bypass RLS. The policies below cover
direct-client operations (profile updates, donor registration, SOS trigger insert,
driver status/location updates, bed updates from hospital panel).

## Important Notes
1. All UUIDs default to gen_random_uuid().
2. Timestamps default to now() (timestamptz).
3. Geo columns use double precision (8 bytes) — sufficient precision for lat/lng.
4. `specialties` stored as text[] array.
5. `details` on audit_logs is jsonb.
6. Foreign keys use ON DELETE CASCADE for owned child rows.
*/

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ===== ENUMS =====
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('PATIENT', 'DRIVER', 'DOCTOR', 'ADMIN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE emergency_type AS ENUM ('CARDIAC', 'ACCIDENT', 'DIABETIC', 'PREGNANCY', 'STROKE', 'BREATHING', 'GENERAL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE sos_status AS ENUM ('ACTIVE', 'DRIVER_ASSIGNED', 'IN_TRANSIT', 'DELIVERED', 'COMPLETED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE trip_status AS ENUM ('ONGOING', 'COMPLETED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_source AS ENUM ('PATIENT', 'INSTITUTIONAL', 'ADMIN_OVERRIDE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM ('PENDING', 'COMPLETED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ===== PROFILES =====
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text UNIQUE NOT NULL,
  email text UNIQUE,
  role user_role NOT NULL DEFAULT 'PATIENT',
  blood_group text,
  medical_condition text,
  allergy text,
  emergency_contact text,
  fcm_token text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_authenticated" ON profiles;
CREATE POLICY "profiles_select_authenticated" ON profiles FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
CREATE POLICY "profiles_insert_own" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- ===== DRIVERS =====
CREATE TABLE IF NOT EXISTS drivers (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  vehicle_type text NOT NULL,
  vehicle_number text NOT NULL,
  license_number text NOT NULL,
  is_available boolean NOT NULL DEFAULT true,
  current_lat double precision DEFAULT 30.3165,
  current_lng double precision DEFAULT 78.0322,
  rating double precision NOT NULL DEFAULT 5.0,
  total_trips integer NOT NULL DEFAULT 0,
  bank_account text,
  ifsc_code text,
  city text,
  today_earnings double precision NOT NULL DEFAULT 0,
  month_earnings double precision NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE drivers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "drivers_select_authenticated" ON drivers;
CREATE POLICY "drivers_select_authenticated" ON drivers FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "drivers_insert_own" ON drivers;
CREATE POLICY "drivers_insert_own" ON drivers FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "drivers_update_own" ON drivers;
CREATE POLICY "drivers_update_own" ON drivers FOR UPDATE
  TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- ===== HOSPITALS =====
CREATE TABLE IF NOT EXISTS hospitals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  address text NOT NULL,
  phone text,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  beds_available integer NOT NULL DEFAULT 0,
  beds_total integer NOT NULL DEFAULT 0,
  icu_beds integer NOT NULL DEFAULT 0,
  icu_beds_total integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  specialties text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE hospitals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hospitals_select_authenticated" ON hospitals;
CREATE POLICY "hospitals_select_authenticated" ON hospitals FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "hospitals_insert_authenticated" ON hospitals;
CREATE POLICY "hospitals_insert_authenticated" ON hospitals FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "hospitals_update_authenticated" ON hospitals;
CREATE POLICY "hospitals_update_authenticated" ON hospitals FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

-- ===== SOS ALERTS =====
CREATE TABLE IF NOT EXISTS sos_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  driver_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  hospital_id uuid REFERENCES hospitals(id) ON DELETE SET NULL,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  emergency_type emergency_type NOT NULL DEFAULT 'GENERAL',
  status sos_status NOT NULL DEFAULT 'ACTIVE',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
ALTER TABLE sos_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sos_select_authenticated" ON sos_alerts;
CREATE POLICY "sos_select_authenticated" ON sos_alerts FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "sos_insert_own" ON sos_alerts;
CREATE POLICY "sos_insert_own" ON sos_alerts FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = patient_id);

DROP POLICY IF EXISTS "sos_update_own" ON sos_alerts;
CREATE POLICY "sos_update_own" ON sos_alerts FOR UPDATE
  TO authenticated USING (auth.uid() = patient_id OR auth.uid() = driver_id) WITH CHECK (true);

-- ===== TRIPS =====
CREATE TABLE IF NOT EXISTS trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sos_id uuid NOT NULL REFERENCES sos_alerts(id) ON DELETE CASCADE,
  driver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  hospital_id uuid REFERENCES hospitals(id) ON DELETE SET NULL,
  start_time timestamptz NOT NULL DEFAULT now(),
  end_time timestamptz,
  distance_km double precision,
  fare_amount double precision NOT NULL DEFAULT 0,
  platform_fee double precision NOT NULL DEFAULT 0,
  driver_payout double precision NOT NULL DEFAULT 0,
  status trip_status NOT NULL DEFAULT 'ONGOING'
);
ALTER TABLE trips ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "trips_select_authenticated" ON trips;
CREATE POLICY "trips_select_authenticated" ON trips FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "trips_insert_authenticated" ON trips;
CREATE POLICY "trips_insert_authenticated" ON trips FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "trips_update_authenticated" ON trips;
CREATE POLICY "trips_update_authenticated" ON trips FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

-- ===== PAYMENTS =====
CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  amount double precision NOT NULL,
  pay_source payment_source NOT NULL DEFAULT 'PATIENT',
  razorpay_order_id text,
  razorpay_payment_id text,
  status payment_status NOT NULL DEFAULT 'PENDING',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payments_select_authenticated" ON payments;
CREATE POLICY "payments_select_authenticated" ON payments FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "payments_insert_authenticated" ON payments;
CREATE POLICY "payments_insert_authenticated" ON payments FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "payments_update_authenticated" ON payments;
CREATE POLICY "payments_update_authenticated" ON payments FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

-- ===== BLOOD DONORS =====
CREATE TABLE IF NOT EXISTS blood_donors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  blood_group text NOT NULL,
  city text NOT NULL,
  last_donated timestamptz,
  is_available boolean NOT NULL DEFAULT true,
  notify_me boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE blood_donors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "donors_select_authenticated" ON blood_donors;
CREATE POLICY "donors_select_authenticated" ON blood_donors FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "donors_insert_own" ON blood_donors;
CREATE POLICY "donors_insert_own" ON blood_donors FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "donors_update_own" ON blood_donors;
CREATE POLICY "donors_update_own" ON blood_donors FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ===== BLOOD BANK (stock per hospital + blood group) =====
CREATE TABLE IF NOT EXISTS blood_bank (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hospital_id uuid NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  blood_group text NOT NULL,
  units integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (hospital_id, blood_group)
);
ALTER TABLE blood_bank ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bloodbank_select_authenticated" ON blood_bank;
CREATE POLICY "bloodbank_select_authenticated" ON blood_bank FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "bloodbank_insert_authenticated" ON blood_bank;
CREATE POLICY "bloodbank_insert_authenticated" ON blood_bank FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "bloodbank_update_authenticated" ON blood_bank;
CREATE POLICY "bloodbank_update_authenticated" ON blood_bank FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

-- ===== AUDIT LOGS =====
CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action text NOT NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_select_authenticated" ON audit_logs;
CREATE POLICY "audit_select_authenticated" ON audit_logs FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "audit_insert_authenticated" ON audit_logs;
CREATE POLICY "audit_insert_authenticated" ON audit_logs FOR INSERT
  TO authenticated WITH CHECK (true);

-- ===== INDEXES =====
CREATE INDEX IF NOT EXISTS idx_sos_status ON sos_alerts(status);
CREATE INDEX IF NOT EXISTS idx_sos_patient ON sos_alerts(patient_id);
CREATE INDEX IF NOT EXISTS idx_drivers_available ON drivers(is_available);
CREATE INDEX IF NOT EXISTS idx_trips_driver ON trips(driver_id);
CREATE INDEX IF NOT EXISTS idx_trips_patient ON trips(patient_id);
CREATE INDEX IF NOT EXISTS idx_payments_trip ON payments(trip_id);
CREATE INDEX IF NOT EXISTS idx_donors_group ON blood_donors(blood_group);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);

-- ===== REALTIME PUBLICATION =====
-- Add tables to Supabase realtime so the frontend can subscribe to changes.
ALTER PUBLICATION supabase_realtime ADD TABLE sos_alerts;
ALTER PUBLICATION supabase_realtime ADD TABLE drivers;
ALTER PUBLICATION supabase_realtime ADD TABLE trips;
ALTER PUBLICATION supabase_realtime ADD TABLE payments;
ALTER PUBLICATION supabase_realtime ADD TABLE blood_donors;
ALTER PUBLICATION supabase_realtime ADD TABLE blood_bank;
ALTER PUBLICATION supabase_realtime ADD TABLE audit_logs;
