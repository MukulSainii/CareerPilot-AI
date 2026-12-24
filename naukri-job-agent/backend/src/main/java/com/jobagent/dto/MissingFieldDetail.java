package com.jobagent.dto;

/**
 * Classifies where a missing application field originates so the user knows whether
 * to update their resume, their Naukri/candidate profile, the job listing, or answer
 * a recruiter screening question.
 */
public record MissingFieldDetail(
        String fieldName,
        String source,
        String description
) {
}
