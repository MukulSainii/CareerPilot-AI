package com.jobagent.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ApprovalRequest(
        @NotNull(message = "applicationVersion is required to bind approval to a specific version")
        Integer applicationVersion,

        Long jobId,

        @Size(max = 500)
        String reason
) {
}
