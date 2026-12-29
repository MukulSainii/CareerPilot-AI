package com.jobagent.dto;

import com.jobagent.entity.enums.SearchExecutionStatus;

import java.time.Instant;
import java.util.List;

public record LinkedInSearchExecutionResponse(
        String executionId,
        String providerName,
        boolean providerConfigured,
        String booleanQuery,
        SearchExecutionStatus status,
        String message,
        int totalDiscovered,
        int newPostsSaved,
        int duplicatesSkipped,
        int opportunitiesExtracted,
        int pagesFetched,
        String errorMessage,
        boolean cancellationRequested,
        Instant startedAt,
        Instant completedAt,
        List<HiringOpportunityResponse> opportunities,
        SourceCapabilitiesResponse capabilities
) {
}
