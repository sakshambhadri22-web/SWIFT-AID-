/*
# Add pending_alerts table for offline driver emergency notifications

## Purpose
When an SOS is triggered and no online driver is available (or the nearest driver is offline),
the alert is stored as a pending alert. When a driver comes back online, they can fetch and
respond to these missed emergencies. Alerts auto-expire after 15 minutes.

## New Tables
- `pending_alerts`
  - `id` (uuid, primary key)
  - `driver_id` (uuid, references profiles, the driver who should receive this)
  - `sos_id` (uuid, references sos_alerts, the original emergency)
  - `patient_id` (uuid, references profiles)
  - `hospital_id` (uuid, references hospitals, nullable)
  - `latitude` (double precision, patient location)
  - `longitude` (double precision, patient location)
  - `emergency_type` (emergency_type enum)
  - `patient_name` (text, denormalized for quick display)
  - `patient_phone` (text, denormalized)
  - `hospital_name` (text, denormalized, nullable)
  - `hospital_address` (text, denormalized, nullable)
  - `hospital_lat` (double precision, nullable)
  - `hospital_lng` (double precision, nullable)
  - `distance_km` (double precision, distance from driver to patient)
  - `fare_amount` (double precision, estimated fare)
  - `status` (text: PENDING, ACCEPTED, EXPIRED, CANCELLED)
  - `expires_at` (timestamptz, auto-set to created_at + 15 minutes)
  - `created_at` (timestamptz, default now())

## Security
- RLS enabled. SELECT/UPDATE open to authenticated (drivers need to read and accept/reject).
- INSERT via edge function (service role, bypasses RLS).

## Important Notes
1. Auto-expiry: a column default sets expires_at = now() + interval '15 minutes'.
2. The SOS trigger edge function will insert here when no online driver is found.
3. Drivers fetch pending alerts on login and when going online.
*/

CREATE TABLE IF NOT EXISTS pending_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  sos_id uuid REFERENCES sos_alerts(id) ON DELETE CASCADE,
  patient_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  hospital_id uuid REFERENCES hospitals(id) ON DELETE SET NULL,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  emergency_type emergency_type NOT NULL DEFAULT 'GENERAL',
  patient_name text,
  patient_phone text,
  hospital_name text,
  hospital_address text,
  hospital_lat double precision,
  hospital_lng double precision,
  distance_km double precision DEFAULT 0,
  fare_amount double precision DEFAULT 0,
  status text NOT NULL DEFAULT 'PENDING',
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '15 minutes'),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE pending_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pending_select_authenticated" ON pending_alerts;
CREATE POLICY "pending_select_authenticated" ON pending_alerts FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "pending_update_authenticated" ON pending_alerts;
CREATE POLICY "pending_update_authenticated" ON pending_alerts FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "pending_insert_authenticated" ON pending_alerts;
CREATE POLICY "pending_insert_authenticated" ON pending_alerts FOR INSERT
  TO authenticated WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_pending_driver ON pending_alerts(driver_id);
CREATE INDEX IF NOT EXISTS idx_pending_status ON pending_alerts(status);
CREATE INDEX IF NOT EXISTS idx_pending_expires ON pending_alerts(expires_at);

ALTER PUBLICATION supabase_realtime ADD TABLE pending_alerts;
