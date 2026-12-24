package com.jobagent.dto;

import java.util.List;

public record BatchOperationResponse(
        int requestedCount,
        int succeededCount,
        int skippedCount,
        List<String> messages,
        List<ApplicationResponse> applications
) {
}
