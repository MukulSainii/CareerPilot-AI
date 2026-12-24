-- Phase 7: Store prepared application form snapshot and missing fields
ALTER TABLE applications
    ADD COLUMN prepared_fields JSON NULL;

ALTER TABLE applications
    ADD COLUMN missing_fields JSON NULL;
