package com.jobagent.dto;

import com.jobagent.entity.enums.ResumeType;
import jakarta.validation.constraints.NotNull;

public record ResumeCustomizeRequest(
        @NotNull(message = "jobId is required")
        Long jobId,

        ResumeType outputFormat
) {
}
