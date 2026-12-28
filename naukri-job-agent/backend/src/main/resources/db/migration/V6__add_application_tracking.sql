-- Phase 12: Applied Jobs Management & Application Tracking
ALTER TABLE applications
    ADD COLUMN application_type VARCHAR(40) NOT NULL DEFAULT 'DIRECT_APPLY';

ALTER TABLE applications
    ADD COLUMN tracking_status VARCHAR(40) NULL;

ALTER TABLE applications
    ADD COLUMN application_method VARCHAR(30) NULL;

ALTER TABLE applications
    ADD COLUMN tracking_notes LONGTEXT NULL;

ALTER TABLE applications
    ADD COLUMN company_career_url VARCHAR(1024) NULL;

CREATE INDEX idx_applications_tracking_status ON applications (tracking_status);
CREATE INDEX idx_applications_type ON applications (application_type);

-- Backfill existing APPLIED applications without losing identity or history
UPDATE applications
SET tracking_status = 'APPLIED',
    application_method = COALESCE(application_method, 'MANUAL')
WHERE application_status = 'APPLIED' AND tracking_status IS NULL;

-- Immutable history of application tracking status transitions
CREATE TABLE application_status_history (
    id BIGINT NOT NULL AUTO_INCREMENT,
    application_id BIGINT NOT NULL,
    previous_status VARCHAR(40) NULL,
    new_status VARCHAR(40) NOT NULL,
    updated_by VARCHAR(60) NOT NULL,
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    notes LONGTEXT NULL,
    CONSTRAINT pk_application_status_history PRIMARY KEY (id),
    CONSTRAINT fk_status_history_application FOREIGN KEY (application_id) REFERENCES applications (id) ON DELETE CASCADE,
    INDEX idx_status_history_application_updated (application_id, updated_at)
);

-- Seed initial history entries for pre-existing APPLIED applications
INSERT INTO application_status_history (application_id, previous_status, new_status, updated_by, updated_at, notes)
SELECT id, NULL, 'APPLIED', 'User', COALESCE(applied_at, updated_at), 'Backfilled existing applied application'
FROM applications
WHERE application_status = 'APPLIED';
