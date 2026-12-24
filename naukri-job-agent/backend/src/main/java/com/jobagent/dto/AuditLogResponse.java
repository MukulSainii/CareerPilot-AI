package com.jobagent.dto;

import java.time.Instant;

public record AuditLogResponse(
        Long id,
        Long applicationId,
        String action,
        String actionDetails,
        Instant createdAt
) {
}
