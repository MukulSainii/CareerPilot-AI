package com.jobagent.dto;

import com.jobagent.entity.enums.JobSource;
import com.jobagent.entity.enums.LinkedInContentType;
import com.jobagent.entity.enums.WorkMode;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record HiringOpportunityResponse(
        Long id,
        Long hiringPostId,
        Long jobId,
        LinkedInContentType contentType,
        String jobTitle,
        String companyName,
        String location,
        Integer experienceMin,
        Integer experienceMax,
        String employmentType,
        WorkMode workMode,
        String salaryText,
        List<String> requiredSkills,
        String hiringSummary,
        JobSource source,
        LocalDate postedDate,
        Boolean shortlisted,
        BigDecimal confidenceScore,
        String originalPostUrl,
        String postContentSnippet,
        String postAuthor,
        String postAuthorProfileUrl,
        Instant extractionTimestamp,
        Boolean aiAnalyzed,
        Boolean isGenuineHiring,
        RecruiterContactResponse recruiter,
        Integer matchScore,
        String recommendation,
        List<String> matchingSkills,
        List<String> missingSkills,
        Boolean experienceMatch,
        Instant createdAt
) {
}
