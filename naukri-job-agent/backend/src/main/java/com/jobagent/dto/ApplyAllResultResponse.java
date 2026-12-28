package com.jobagent.dto;

import java.util.List;

public record ApplyAllResultResponse(
        int processedCount,
        int appliedCount,
        int failedCount,
        int needsAttentionCount,
        int skippedExternalCount,
        int skippedAlreadyAppliedCount,
        List<ItemOutcome> outcomes
) {
    public record ItemOutcome(
            Long applicationId,
            Long jobId,
            String jobTitle,
            String companyName,
            String result,
            String message
    ) {
    }
}
