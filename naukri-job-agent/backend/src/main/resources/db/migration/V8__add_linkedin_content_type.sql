-- =====================================================================
-- Add LinkedIn-style Content Type (ALL / JOBS / POSTS / GROUPS)
-- Compatible with MySQL 8.x and H2 MySQL mode.
-- Backfills existing records accurately from their LinkedIn URLs.
-- =====================================================================

ALTER TABLE hiring_posts
    ADD COLUMN content_type VARCHAR(20) NOT NULL DEFAULT 'POSTS';

CREATE INDEX idx_hiring_posts_content_type ON hiring_posts (content_type);

ALTER TABLE hiring_opportunities
    ADD COLUMN content_type VARCHAR(20) NOT NULL DEFAULT 'POSTS';

CREATE INDEX idx_opp_content_type ON hiring_opportunities (content_type);

ALTER TABLE linkedin_search_configurations
    ADD COLUMN content_type VARCHAR(20) NOT NULL DEFAULT 'ALL';

-- Backfill existing hiring_posts from post_url patterns
UPDATE hiring_posts
SET content_type = 'JOBS'
WHERE LOWER(COALESCE(post_url, '')) LIKE '%linkedin.com/jobs/%';

UPDATE hiring_posts
SET content_type = 'GROUPS'
WHERE LOWER(COALESCE(post_url, '')) LIKE '%linkedin.com/groups/%';

-- Backfill existing hiring_opportunities from parent hiring_post
UPDATE hiring_opportunities o
SET content_type = (
    SELECT p.content_type FROM hiring_posts p WHERE p.id = o.hiring_post_id
);

-- Update default seeded search configuration to ALL
UPDATE linkedin_search_configurations
SET content_type = 'ALL'
WHERE is_default = TRUE;
