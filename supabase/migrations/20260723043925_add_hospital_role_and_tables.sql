/*
# Add HOSPITAL role, hospital_staff and hospital_responses tables

## Purpose
Replace the DOCTOR role with a HOSPITAL role for hospital in-charge/receptionist.
Add tables to track hospital staff and hospital responses to incoming SOS alerts.

## Changes
1. Add 'HOSPITAL' to user_role enum (DOCTOR remains for backward compat).
2. New table `hospital_staff` — links users to hospitals with designation + on-duty status.
3. New table `hospital_responses` — tracks whether a hospital confirmed or redirected an SOS.
4. Add `ot_available` boolean column to `hospitals` table.

## New Tables
- `hospital_staff`
  - id (uuid PK)
  - hospital_id (uuid FK → hospitals)
  - user_id (uuid FK → profiles)
  - designation (text: IN_CHARGE, DOCTOR, NURSE)
  - is_on_duty (boolean default true)
  - created_at (timestamptz)

- `hospital_responses`
  - id (uuid PK)
  - sos_id (uuid FK → sos_alerts)
  - hospital_id (uuid FK → hospitals)
  - response (text: CONFIRMED, REDIRECTED, PENDING)
  - reason (text, nullable)
  - redirect_hospital_id (uuid, nullable)
  - responded_at (timestamptz)
  - created_at (timestamptz)

## Security
- RLS enabled on both tables, SELECT/INSERT/UPDATE open to authenticated.
*/

-- Add HOSPITAL to user_role enum
DO $$ BEGIN
  ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'HOSPITAL';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Add ot_available to hospitals
DO $$ BEGIN
  ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS ot_available boolean NOT NULL DEFAULT true;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- hospital_staff table
CREATE TABLE IF NOT EXISTS hospital_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hospital_id uuid NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  designation text NOT NULL DEFAULT 'IN_CHARGE',
  is_on_duty boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (hospital_id, user_id)
);
ALTER TABLE hospital_staff ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hospital_staff_select" ON hospital_staff;
CREATE POLICY "hospital_staff_select" ON hospital_staff FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "hospital_staff_insert" ON hospital_staff;
CREATE POLICY "hospital_staff_insert" ON hospital_staff FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "hospital_staff_update" ON hospital_staff;
CREATE POLICY "hospital_staff_update" ON hospital_staff FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

-- hospital_responses table
CREATE TABLE IF NOT EXISTS hospital_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sos_id uuid NOT NULL REFERENCES sos_alerts(id) ON DELETE CASCADE,
  hospital_id uuid NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  response text NOT NULL DEFAULT 'PENDING',
  reason text,
  redirect_hospital_id uuid REFERENCES hospitals(id) ON DELETE SET NULL,
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE hospital_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hospital_responses_select" ON hospital_responses;
CREATE POLICY "hospital_responses_select" ON hospital_responses FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "hospital_responses_insert" ON hospital_responses;
CREATE POLICY "hospital_responses_insert" ON hospital_responses FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "hospital_responses_update" ON hospital_responses;
CREATE POLICY "hospital_responses_update" ON hospital_responses FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_hospital_staff_user ON hospital_staff(user_id);
CREATE INDEX IF NOT EXISTS idx_hospital_staff_hospital ON hospital_staff(hospital_id);
CREATE INDEX IF NOT EXISTS idx_hospital_responses_sos ON hospital_responses(sos_id);
CREATE INDEX IF NOT EXISTS idx_hospital_responses_hospital ON hospital_responses(hospital_id);

ALTER PUBLICATION supabase_realtime ADD TABLE hospital_staff;
ALTER PUBLICATION supabase_realtime ADD TABLE hospital_responses;
