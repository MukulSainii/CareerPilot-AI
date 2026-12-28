package com.jobagent.dto;

import com.jobagent.entity.enums.ApplicationMethod;
import jakarta.validation.constraints.Size;

public record SubmitApplicationRequest(
        Integer applicationVersion,

        Long jobId,

        @Size(max = 255)
        String manualSubmissionReference,

        ApplicationMethod applicationMethod
) {
    public SubmitApplicationRequest(
            Integer applicationVersion,
            Long jobId,
            String manualSubmissionReference) {
        this(applicationVersion, jobId, manualSubmissionReference, null);
    }
}
