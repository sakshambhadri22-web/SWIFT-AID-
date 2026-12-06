/*
# Add denormalized SOS patient and hospital details

1. New columns
- `sos_alerts.patient_name` stores the patient display name for responders.
- `sos_alerts.patient_phone` stores the callback number for responders.
- `sos_alerts.patient_blood_group` stores blood group information.
- `sos_alerts.patient_condition` stores the known medical condition.
- `sos_alerts.patient_allergy` stores allergy information.
- `sos_alerts.hospital_name` stores the selected hospital display name.
- `sos_alerts.hospital_lat` and `sos_alerts.hospital_lng` store the destination coordinates.
- `sos_alerts.driver_accepted_at` stores the time a driver accepts.

2. Modified tables
- Adds nullable display and tracking columns to the existing `sos_alerts` table only.
- Keeps existing rows and constraints unchanged.

3. Security
- Existing `sos_alerts` RLS policies remain in place.
- No new table or policy is created.

4. Realtime
- Keeps `sos_alerts` in the Supabase Realtime publication.
- Ensures full row images are emitted for realtime updates.
*/

ALTER TABLE sos_alerts
  ADD COLUMN IF NOT EXISTS patient_name text,
  ADD COLUMN IF NOT EXISTS patient_phone text,
  ADD COLUMN IF NOT EXISTS patient_blood_group text,
  ADD COLUMN IF NOT EXISTS patient_condition text,
  ADD COLUMN IF NOT EXISTS patient_allergy text,
  ADD COLUMN IF NOT EXISTS hospital_name text,
  ADD COLUMN IF NOT EXISTS hospital_lat double precision,
  ADD COLUMN IF NOT EXISTS hospital_lng double precision,
  ADD COLUMN IF NOT EXISTS driver_accepted_at timestamptz;

ALTER TABLE sos_alerts REPLICA IDENTITY FULL;

DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE sos_alerts;
  EXCEPTION WHEN duplicate_object THEN
    NULL;
  END;
END $$;