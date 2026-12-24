package com.jobagent.dto;

import java.util.List;

public record JobSearchResponse(
        String mode,
        boolean manualFallbackRequired,
        String message,
        int discoveredCount,
        int savedCount,
        int duplicateCount,
        List<JobResponse> savedJobs
) {
}
