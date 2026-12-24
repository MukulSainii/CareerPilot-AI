package com.jobagent.dto;

import java.time.Instant;

public record HealthResponse(
        String status,
        String service,
        String version,
        String databaseStatus,
        String databaseProduct,
        Instant timestamp
) {
}
