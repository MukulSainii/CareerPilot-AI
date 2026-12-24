package com.jobagent.dto;

import java.util.List;

/**
 * Structured information extracted strictly from resume text without inventing missing values.
 */
public record ResumeParsedData(
        String name,
        String email,
        String phone,
        List<String> technicalSkills,
        List<String> experience,
        List<String> projects,
        List<String> education,
        List<String> certifications
) {
}
