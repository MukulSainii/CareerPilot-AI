-- =====================================================================
-- Phase 2: Core Domain Schema (MySQL 8.x + H2 MySQL-mode compatible)
-- JSON approach chosen consistently for variable list fields:
--   user_preferences: target_roles, skills, preferred_locations
--   job_analyses:     matching_skills, missing_skills
-- Resume binary files are stored outside the database; only metadata
-- and file paths are persisted in the resumes table.
-- =====================================================================

CREATE TABLE users (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_users PRIMARY KEY (id),
    CONSTRAINT uk_users_email UNIQUE (email)
);

CREATE TABLE user_preferences (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    target_roles JSON NOT NULL,
    skills JSON NOT NULL,
    preferred_locations JSON NOT NULL,
    minimum_experience INT NOT NULL DEFAULT 0,
    maximum_experience INT NOT NULL DEFAULT 10,
    minimum_match_score INT NOT NULL DEFAULT 70,
    approval_required BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_user_preferences PRIMARY KEY (id),
    CONSTRAINT uk_user_preferences_user UNIQUE (user_id),
    CONSTRAINT fk_user_preferences_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT chk_pref_exp_range CHECK (minimum_experience >= 0 AND maximum_experience >= minimum_experience),
    CONSTRAINT chk_pref_match_score CHECK (minimum_match_score >= 0 AND minimum_match_score <= 100)
);

CREATE TABLE resumes (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    original_file_name VARCHAR(255) NOT NULL,
    stored_file_path VARCHAR(1024) NOT NULL,
    extracted_text LONGTEXT NULL,
    resume_type VARCHAR(20) NOT NULL,
    is_original BOOLEAN NOT NULL DEFAULT TRUE,
    version_number INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_resumes PRIMARY KEY (id),
    CONSTRAINT fk_resumes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    INDEX idx_resumes_user_created (user_id, created_at),
    INDEX idx_resumes_is_original (is_original)
);

CREATE TABLE jobs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    external_job_id VARCHAR(150) NULL,
    title VARCHAR(255) NOT NULL,
    company_name VARCHAR(255) NOT NULL,
    location VARCHAR(255) NULL,
    experience_min INT NULL,
    experience_max INT NULL,
    salary_min DECIMAL(15, 2) NULL,
    salary_max DECIMAL(15, 2) NULL,
    job_description LONGTEXT NOT NULL,
    job_url VARCHAR(1024) NULL,
    posted_date DATE NULL,
    source VARCHAR(40) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_jobs PRIMARY KEY (id),
    CONSTRAINT uk_jobs_source_external_id UNIQUE (source, external_job_id),
    INDEX idx_jobs_company (company_name),
    INDEX idx_jobs_location (location),
    INDEX idx_jobs_created_at (created_at),
    INDEX idx_jobs_source (source)
);

CREATE TABLE job_analyses (
    id BIGINT NOT NULL AUTO_INCREMENT,
    job_id BIGINT NOT NULL,
    resume_id BIGINT NOT NULL,
    match_score INT NOT NULL,
    matching_skills JSON NOT NULL,
    missing_skills JSON NOT NULL,
    experience_match BOOLEAN NOT NULL DEFAULT FALSE,
    recommendation VARCHAR(60) NOT NULL,
    analysis_explanation LONGTEXT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_job_analyses PRIMARY KEY (id),
    CONSTRAINT uk_job_analyses_job_resume UNIQUE (job_id, resume_id),
    CONSTRAINT fk_job_analyses_job FOREIGN KEY (job_id) REFERENCES jobs (id) ON DELETE CASCADE,
    CONSTRAINT fk_job_analyses_resume FOREIGN KEY (resume_id) REFERENCES resumes (id) ON DELETE CASCADE,
    CONSTRAINT chk_analysis_match_score CHECK (match_score >= 0 AND match_score <= 100),
    INDEX idx_job_analyses_match_score (match_score),
    INDEX idx_job_analyses_created_at (created_at)
);

CREATE TABLE applications (
    id BIGINT NOT NULL AUTO_INCREMENT,
    job_id BIGINT NOT NULL,
    resume_id BIGINT NOT NULL,
    application_status VARCHAR(40) NOT NULL,
    approval_status VARCHAR(40) NOT NULL,
    application_version INT NOT NULL DEFAULT 1,
    version BIGINT NOT NULL DEFAULT 0,
    applied_at TIMESTAMP(6) NULL,
    submission_reference VARCHAR(255) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_applications PRIMARY KEY (id),
    CONSTRAINT uk_applications_job UNIQUE (job_id),
    CONSTRAINT fk_applications_job FOREIGN KEY (job_id) REFERENCES jobs (id) ON DELETE RESTRICT,
    CONSTRAINT fk_applications_resume FOREIGN KEY (resume_id) REFERENCES resumes (id) ON DELETE RESTRICT,
    INDEX idx_applications_status (application_status),
    INDEX idx_applications_approval_status (approval_status),
    INDEX idx_applications_applied_at (applied_at)
);

CREATE TABLE application_approvals (
    id BIGINT NOT NULL AUTO_INCREMENT,
    application_id BIGINT NOT NULL,
    approval_status VARCHAR(40) NOT NULL,
    approved_at TIMESTAMP(6) NULL,
    rejected_at TIMESTAMP(6) NULL,
    application_version INT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_application_approvals PRIMARY KEY (id),
    CONSTRAINT fk_approvals_application FOREIGN KEY (application_id) REFERENCES applications (id) ON DELETE CASCADE,
    INDEX idx_approvals_application_version (application_id, application_version),
    INDEX idx_approvals_status (approval_status)
);

CREATE TABLE application_audit_logs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    application_id BIGINT NOT NULL,
    action VARCHAR(80) NOT NULL,
    action_details LONGTEXT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_application_audit_logs PRIMARY KEY (id),
    CONSTRAINT fk_audit_logs_application FOREIGN KEY (application_id) REFERENCES applications (id) ON DELETE CASCADE,
    INDEX idx_audit_logs_application_created (application_id, created_at)
);
