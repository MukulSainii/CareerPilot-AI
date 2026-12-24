package com.jobagent.dto;

import java.util.List;

public record ResumeCustomizationResponse(
        ResumeResponse originalResume,
        ResumeResponse customizedResume,
        Long jobId,
        String jobTitle,
        String companyName,
        Integer matchScore,
        List<String> highlightedSkills,
        String customizationSource,
        String comparisonSummary
) {
}
