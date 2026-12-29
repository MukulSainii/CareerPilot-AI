package com.jobagent.dto;

import com.jobagent.entity.enums.WorkMode;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public record HiringPostAnalysisResponse(
        Long hiringPostId,
        Boolean genuineHiringOpportunity,
        String analysisSource,
        String hiringSummary,
        List<ExtractedPosition> positions,
        ExtractedRecruiter recruiter,
        List<String> missingOrAmbiguousInfo,
        Map<String, Double> confidenceScores,
        Instant analyzedAt
) {
    public record ExtractedPosition(
            String jobTitle,
            String companyName,
            String location,
            Integer experienceMin,
            Integer experienceMax,
            String employmentType,
            WorkMode workMode,
            String salaryText,
            List<String> requiredSkills,
            String summary,
            Double confidence
    ) {
    }

    public record ExtractedRecruiter(
            String name,
            String designation,
            String companyName,
            String linkedinProfileUrl,
            String email,
            String phone
    ) {
    }
}
