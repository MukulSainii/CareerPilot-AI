-- Phase 10+: Persist reusable candidate profile & screening answers across job openings
ALTER TABLE user_preferences
    ADD COLUMN saved_profile_answers JSON NULL;
