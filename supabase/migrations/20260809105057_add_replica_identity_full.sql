/*
# Enable REPLICA IDENTITY FULL for realtime tables

## Why
Supabase Realtime sends UPDATE events with only the changed columns by default.
When the frontend uses a filter like `driver_id=eq.<uuid>` on a postgres_changes
subscription, the filter is applied against the replica identity. Without
REPLICA IDENTITY FULL, an UPDATE that changes `driver_id` from NULL to a value
will NOT match the filter and the client never receives the event.

Setting REPLICA IDENTITY FULL ensures the full row is sent with every INSERT,
UPDATE, and DELETE, so all realtime filters work correctly.

## Changes
- ALTER TABLE ... REPLICA IDENTITY FULL on all tables used in realtime subscriptions:
  sos_alerts, drivers, trips, payments, pending_alerts, hospital_staff,
  hospital_responses, blood_bank, blood_donors, audit_logs, family_members,
  live_tracking_links, driver_rewards, driver_milestones, false_alarms, profiles, hospitals
*/

ALTER TABLE sos_alerts REPLICA IDENTITY FULL;
ALTER TABLE drivers REPLICA IDENTITY FULL;
ALTER TABLE trips REPLICA IDENTITY FULL;
ALTER TABLE payments REPLICA IDENTITY FULL;
ALTER TABLE pending_alerts REPLICA IDENTITY FULL;
ALTER TABLE hospital_staff REPLICA IDENTITY FULL;
ALTER TABLE hospital_responses REPLICA IDENTITY FULL;
ALTER TABLE blood_bank REPLICA IDENTITY FULL;
ALTER TABLE blood_donors REPLICA IDENTITY FULL;
ALTER TABLE audit_logs REPLICA IDENTITY FULL;
ALTER TABLE family_members REPLICA IDENTITY FULL;
ALTER TABLE live_tracking_links REPLICA IDENTITY FULL;
ALTER TABLE driver_rewards REPLICA IDENTITY FULL;
ALTER TABLE driver_milestones REPLICA IDENTITY FULL;
ALTER TABLE false_alarms REPLICA IDENTITY FULL;
ALTER TABLE profiles REPLICA IDENTITY FULL;
ALTER TABLE hospitals REPLICA IDENTITY FULL;

-- Ensure all these tables are in the realtime publication (idempotent)
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT unnest(ARRAY[
    'sos_alerts','drivers','trips','payments','pending_alerts',
    'hospital_staff','hospital_responses','blood_bank','blood_donors',
    'audit_logs','family_members','live_tracking_links',
    'driver_rewards','driver_milestones','false_alarms','profiles','hospitals'
  ])
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I', t);
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END LOOP;
END $$;
