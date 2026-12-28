package com.jobagent.dto;

import java.time.Instant;

public record StatusHistoryResponse(
        Long id,
        Long applicationId,
        String previousStatus,
        String newStatus,
        String updatedBy,
        Instant updatedAt,
        String notes
) {
}
