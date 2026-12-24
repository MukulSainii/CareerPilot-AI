-- =====================================================================
-- Phase 2: Seed default user and initial job preferences (Section 6)
-- Preferences are stored in MySQL so users can update them from the UI
-- rather than hardcoding them inside service classes.
-- =====================================================================

INSERT INTO users (name, email)
VALUES ('Default Candidate', 'candidate@local.jobagent');

INSERT INTO user_preferences (
    user_id,
    target_roles,
    skills,
    preferred_locations,
    minimum_experience,
    maximum_experience,
    minimum_match_score,
    approval_required
)
SELECT
    u.id,
    JSON_ARRAY('Java Developer', 'Spring Boot Developer', 'Java Full Stack Developer', 'Full Stack Developer'),
    JSON_ARRAY('Java', 'Spring Boot', 'Microservices', 'Hibernate', 'React', 'JavaScript', 'MySQL', 'MongoDB', 'Kafka', 'REST API', 'Spring Security', 'Spring Data JPA'),
    JSON_ARRAY('Ahmedabad', 'Bangalore', 'Pune', 'Hyderabad', 'Remote'),
    3,
    5,
    70,
    TRUE
FROM users u
WHERE u.email = 'candidate@local.jobagent';
