/*
# Add family tracking, driver rewards, false alarm, and milestone tables

## Purpose
Support family live tracking links, driver reward/milestone system, false alarm detection + patient blacklist, and admin analytics.

## New Tables
1. `family_members` — patient's emergency contacts (name, phone, whatsapp, relationship, is_primary)
2. `live_tracking_links` — unique no-login tracking URLs per SOS (tracking_code, expires_at, view_count)
3. `driver_rewards` — milestone/efficiency/streak/night/remote rewards (amount, status PENDING/PAID/CANCELLED)
4. `false_alarms` — false emergency detection log (detection_method, reported_by)
5. `driver_milestones` — achieved milestones per driver (milestone 10/25/50/100, reward_amount, reward_status)

## Modified Tables
- `profiles`: add false_alarm_count, warning_level, is_blocked, blocked_until, block_reason columns

## Security
- RLS enabled on all new tables. SELECT/INSERT/UPDATE open to authenticated.
- `live_tracking_links` SELECT open to anon (family members don't log in).
*/

-- profiles new columns
DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS false_alarm_count int NOT NULL DEFAULT 0;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS warning_level int NOT NULL DEFAULT 0;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_blocked boolean NOT NULL DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS blocked_until timestamptz;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN IF NOT EXISTS block_reason text;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- 1. family_members
CREATE TABLE IF NOT EXISTS family_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text NOT NULL,
  whatsapp text,
  relationship text NOT NULL DEFAULT 'Family',
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "family_members_select" ON family_members;
CREATE POLICY "family_members_select" ON family_members FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "family_members_insert" ON family_members;
CREATE POLICY "family_members_insert" ON family_members FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "family_members_update" ON family_members;
CREATE POLICY "family_members_update" ON family_members FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "family_members_delete" ON family_members;
CREATE POLICY "family_members_delete" ON family_members FOR DELETE TO authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_family_members_patient ON family_members(patient_id);

-- 2. live_tracking_links
CREATE TABLE IF NOT EXISTS live_tracking_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sos_id uuid NOT NULL REFERENCES sos_alerts(id) ON DELETE CASCADE,
  tracking_code text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '6 hours'),
  view_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE live_tracking_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tracking_links_select" ON live_tracking_links;
CREATE POLICY "tracking_links_select" ON live_tracking_links FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "tracking_links_insert" ON live_tracking_links;
CREATE POLICY "tracking_links_insert" ON live_tracking_links FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "tracking_links_update" ON live_tracking_links;
CREATE POLICY "tracking_links_update" ON live_tracking_links FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE INDEX IF NOT EXISTS idx_tracking_code ON live_tracking_links(tracking_code);
CREATE INDEX IF NOT EXISTS idx_tracking_sos ON live_tracking_links(sos_id);

-- 3. driver_rewards
CREATE TABLE IF NOT EXISTS driver_rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reward_type text NOT NULL DEFAULT 'EFFICIENCY',
  amount numeric NOT NULL DEFAULT 0,
  reason text,
  status text NOT NULL DEFAULT 'PENDING',
  trip_id uuid REFERENCES trips(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
ALTER TABLE driver_rewards ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "driver_rewards_select" ON driver_rewards;
CREATE POLICY "driver_rewards_select" ON driver_rewards FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "driver_rewards_insert" ON driver_rewards;
CREATE POLICY "driver_rewards_insert" ON driver_rewards FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "driver_rewards_update" ON driver_rewards;
CREATE POLICY "driver_rewards_update" ON driver_rewards FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE INDEX IF NOT EXISTS idx_rewards_driver ON driver_rewards(driver_id);
CREATE INDEX IF NOT EXISTS idx_rewards_status ON driver_rewards(status);

-- 4. false_alarms
CREATE TABLE IF NOT EXISTS false_alarms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  sos_id uuid NOT NULL REFERENCES sos_alerts(id) ON DELETE CASCADE,
  detection_method text NOT NULL DEFAULT 'PATIENT_CANCEL',
  reported_by text NOT NULL DEFAULT 'SYSTEM',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE false_alarms ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "false_alarms_select" ON false_alarms;
CREATE POLICY "false_alarms_select" ON false_alarms FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "false_alarms_insert" ON false_alarms;
CREATE POLICY "false_alarms_insert" ON false_alarms FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "false_alarms_update" ON false_alarms;
CREATE POLICY "false_alarms_update" ON false_alarms FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE INDEX IF NOT EXISTS idx_false_alarms_patient ON false_alarms(patient_id);

-- 5. driver_milestones
CREATE TABLE IF NOT EXISTS driver_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  milestone int NOT NULL,
  achieved_at timestamptz NOT NULL DEFAULT now(),
  reward_amount numeric NOT NULL DEFAULT 0,
  reward_status text NOT NULL DEFAULT 'PENDING',
  UNIQUE (driver_id, milestone)
);
ALTER TABLE driver_milestones ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "driver_milestones_select" ON driver_milestones;
CREATE POLICY "driver_milestones_select" ON driver_milestones FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "driver_milestones_insert" ON driver_milestones;
CREATE POLICY "driver_milestones_insert" ON driver_milestones FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "driver_milestones_update" ON driver_milestones;
CREATE POLICY "driver_milestones_update" ON driver_milestones FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE INDEX IF NOT EXISTS idx_milestones_driver ON driver_milestones(driver_id);

ALTER PUBLICATION supabase_realtime ADD TABLE family_members;
ALTER PUBLICATION supabase_realtime ADD TABLE live_tracking_links;
ALTER PUBLICATION supabase_realtime ADD TABLE driver_rewards;
ALTER PUBLICATION supabase_realtime ADD TABLE false_alarms;
ALTER PUBLICATION supabase_realtime ADD TABLE driver_milestones;
