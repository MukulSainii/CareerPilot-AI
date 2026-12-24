package com.jobagent.dto;

/**
 * Deterministic weighted scoring breakdown (total 100 points):
 * - Technical skill match: 40%
 * - Experience match:      25%
 * - Job role match:        20%
 * - Location match:        10%
 * - Other requirements:     5%
 */
public record ScoreBreakdown(
        int technicalSkillsScore,
        int experienceScore,
        int jobRoleScore,
        int locationScore,
        int otherRequirementsScore
) {
    public int total() {
        return Math.min(100, Math.max(0,
                technicalSkillsScore + experienceScore + jobRoleScore + locationScore + otherRequirementsScore));
    }
}
