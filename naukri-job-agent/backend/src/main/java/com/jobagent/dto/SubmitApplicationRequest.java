package com.jobagent.dto;

import jakarta.validation.constraints.Size;

public record SubmitApplicationRequest(
        Integer applicationVersion,

        Long jobId,

        @Size(max = 255)
        String manualSubmissionReference
) {
}
