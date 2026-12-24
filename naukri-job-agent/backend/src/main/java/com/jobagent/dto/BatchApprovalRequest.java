package com.jobagent.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record BatchApprovalRequest(
        @NotEmpty(message = "Select at least one application to approve")
        @Valid
        List<ApprovalTarget> targets,

        @Size(max = 500)
        String reason
) {
    public record ApprovalTarget(
            @NotNull Long applicationId,
            @NotNull Long jobId,
            @NotNull Integer applicationVersion
    ) {
    }
}
