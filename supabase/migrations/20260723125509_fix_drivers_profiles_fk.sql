-- Fix: drivers table was missing FK constraint to profiles
-- This caused "Could not find a relationship between 'drivers' and 'profiles'" errors
-- when the frontend used `select('*, profile:profiles(name, phone)')` join syntax.

ALTER TABLE drivers
  DROP CONSTRAINT IF EXISTS drivers_id_fkey;

ALTER TABLE drivers
  ADD CONSTRAINT drivers_id_fkey
  FOREIGN KEY (id)
  REFERENCES profiles(id)
  ON DELETE CASCADE;

-- Reload PostgREST schema cache so the new relationship is immediately visible
NOTIFY pgrst, 'reload schema';
