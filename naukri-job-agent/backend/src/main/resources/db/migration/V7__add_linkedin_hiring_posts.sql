-- =====================================================================
-- Phase 13: LinkedIn Hiring Posts Discovery & Contact Extraction
-- Compatible with MySQL 8.x and H2 MySQL mode.
-- Stores hiring posts, extracted multi-role opportunities linked to
-- existing jobs table (no duplication), validated recruiter contacts,
-- saved Boolean search configurations, and search execution logs.
-- =====================================================================

CREATE TABLE recruiter_contacts (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(255) NULL,
    linkedin_profile_url VARCHAR(1024) NULL,
    designation VARCHAR(255) NULL,
    company_name VARCHAR(255) NULL,
    email VARCHAR(255) NULL,
    phone VARCHAR(50) NULL,
    source VARCHAR(40) NOT NULL DEFAULT 'LINKEDIN',
    source_post_url VARCHAR(1024) NULL,
    email_valid BOOLEAN NOT NULL DEFAULT FALSE,
    phone_valid BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_recruiter_contacts PRIMARY KEY (id),
    INDEX idx_recruiter_contacts_email (email),
    INDEX idx_recruiter_contacts_company (company_name),
    INDEX idx_recruiter_contacts_source (source)
);

CREATE TABLE hiring_posts (
    id BIGINT NOT NULL AUTO_INCREMENT,
    source VARCHAR(40) NOT NULL DEFAULT 'LINKEDIN',
    source_post_id VARCHAR(150) NULL,
    post_url VARCHAR(1024) NULL,
    post_url_hash VARCHAR(64) NULL,
    content LONGTEXT NOT NULL,
    content_hash VARCHAR(64) NOT NULL,
    posted_date DATE NULL,
    author_name VARCHAR(255) NULL,
    author_profile_url VARCHAR(1024) NULL,
    author_designation VARCHAR(255) NULL,
    author_type VARCHAR(40) NULL,
    company_name VARCHAR(255) NULL,
    search_query VARCHAR(1000) NULL,
    search_provider VARCHAR(80) NULL,
    extraction_timestamp TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    is_genuine_hiring BOOLEAN NULL,
    ai_analyzed BOOLEAN NOT NULL DEFAULT FALSE,
    ai_analysis_source VARCHAR(60) NULL,
    ai_summary LONGTEXT NULL,
    ai_missing_info JSON NULL,
    ai_confidence_scores JSON NULL,
    ai_raw_analysis JSON NULL,
    ai_analyzed_at TIMESTAMP(6) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_hiring_posts PRIMARY KEY (id),
    CONSTRAINT uk_hiring_posts_source_post_id UNIQUE (source, source_post_id),
    CONSTRAINT uk_hiring_posts_url_hash UNIQUE (post_url_hash),
    INDEX idx_hiring_posts_source (source),
    INDEX idx_hiring_posts_posted_date (posted_date),
    INDEX idx_hiring_posts_company (company_name),
    INDEX idx_hiring_posts_content_hash (content_hash)
);

CREATE TABLE hiring_opportunities (
    id BIGINT NOT NULL AUTO_INCREMENT,
    hiring_post_id BIGINT NOT NULL,
    job_id BIGINT NULL,
    recruiter_contact_id BIGINT NULL,
    job_title VARCHAR(255) NOT NULL,
    normalized_title VARCHAR(255) NOT NULL,
    company_name VARCHAR(255) NULL,
    location VARCHAR(255) NULL,
    experience_min INT NULL,
    experience_max INT NULL,
    employment_type VARCHAR(80) NULL,
    work_mode VARCHAR(40) NULL,
    salary_text VARCHAR(255) NULL,
    required_skills JSON NOT NULL,
    hiring_summary LONGTEXT NULL,
    source VARCHAR(40) NOT NULL DEFAULT 'LINKEDIN',
    posted_date DATE NULL,
    shortlisted BOOLEAN NOT NULL DEFAULT FALSE,
    confidence_score DECIMAL(5, 2) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_hiring_opportunities PRIMARY KEY (id),
    CONSTRAINT uk_opp_post_normalized_title UNIQUE (hiring_post_id, normalized_title),
    CONSTRAINT fk_opp_hiring_post FOREIGN KEY (hiring_post_id) REFERENCES hiring_posts (id) ON DELETE CASCADE,
    CONSTRAINT fk_opp_job FOREIGN KEY (job_id) REFERENCES jobs (id) ON DELETE SET NULL,
    CONSTRAINT fk_opp_recruiter FOREIGN KEY (recruiter_contact_id) REFERENCES recruiter_contacts (id) ON DELETE SET NULL,
    INDEX idx_opp_job_title (job_title),
    INDEX idx_opp_company_name (company_name),
    INDEX idx_opp_location (location),
    INDEX idx_opp_source (source),
    INDEX idx_opp_posted_date (posted_date),
    INDEX idx_opp_shortlisted (shortlisted)
);

CREATE TABLE linkedin_search_configurations (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL,
    boolean_query VARCHAR(1000) NOT NULL,
    search_type VARCHAR(20) NOT NULL DEFAULT 'POSTS',
    date_posted VARCHAR(30) NULL,
    custom_date_from DATE NULL,
    custom_date_to DATE NULL,
    posted_by VARCHAR(30) NULL,
    locations JSON NOT NULL,
    experience_min INT NULL,
    experience_max INT NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_linkedin_search_configs PRIMARY KEY (id),
    INDEX idx_linkedin_cfg_default (is_default)
);

CREATE TABLE linkedin_search_executions (
    id VARCHAR(64) NOT NULL,
    provider_name VARCHAR(80) NOT NULL,
    boolean_query VARCHAR(1000) NOT NULL,
    filters_json JSON NULL,
    status VARCHAR(30) NOT NULL,
    total_discovered INT NOT NULL DEFAULT 0,
    new_posts_saved INT NOT NULL DEFAULT 0,
    duplicates_skipped INT NOT NULL DEFAULT 0,
    opportunities_extracted INT NOT NULL DEFAULT 0,
    pages_fetched INT NOT NULL DEFAULT 0,
    error_message LONGTEXT NULL,
    started_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    completed_at TIMESTAMP(6) NULL,
    cancellation_requested BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT pk_linkedin_search_exec PRIMARY KEY (id),
    INDEX idx_linkedin_exec_status (status),
    INDEX idx_linkedin_exec_started (started_at)
);

INSERT INTO linkedin_search_configurations (
    name,
    boolean_query,
    search_type,
    date_posted,
    posted_by,
    locations,
    is_default
) VALUES (
    'Default Java / Spring Boot Hiring Posts',
    '("Java Developer" OR "Java Full Stack Developer" OR "Spring Boot Developer") AND (Hiring OR Opening OR Recruitment)',
    'POSTS',
    'PAST_WEEK',
    'ANYONE',
    JSON_ARRAY('India'),
    TRUE
);
