package com.jobagent.dto;

import java.time.Instant;
import java.util.List;

public record JobAnalysisResponse(
        Long id,
        Long jobId,
        Long resumeId,
        Integer matchScore,
        List<String> matchingSkills,
        List<String> missingSkills,
        Boolean experienceMatch,
        String recommendation,
        String explanation,
        String analysisSource,
        ScoreBreakdown scoreBreakdown,
        Instant createdAt
) {
}
