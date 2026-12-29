package com.jobagent.dto;

import com.jobagent.entity.enums.JobSource;
import com.jobagent.entity.enums.LinkedInContentType;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public record HiringPostResponse(
        Long id,
        JobSource source,
        LinkedInContentType contentType,
        String sourcePostId,
        String postUrl,
        String content,
        LocalDate postedDate,
        String authorName,
        String authorProfileUrl,
        String authorDesignation,
        String authorType,
        String companyName,
        String searchQuery,
        String searchProvider,
        Instant extractionTimestamp,
        Boolean isGenuineHiring,
        Boolean aiAnalyzed,
        String aiAnalysisSource,
        String aiSummary,
        List<String> aiMissingInfo,
        Map<String, Double> aiConfidenceScores,
        Instant aiAnalyzedAt,
        List<HiringOpportunityResponse> opportunities,
        Instant createdAt
) {
}
