package com.jobagent.dto;

import jakarta.validation.constraints.Size;

public record ConfirmManualSubmissionRequest(
        boolean confirmed,

        @Size(max = 255)
        String submissionReference,

        @Size(max = 1024)
        String companyCareerUrl,

        @Size(max = 2000)
        String notes
) {
}
