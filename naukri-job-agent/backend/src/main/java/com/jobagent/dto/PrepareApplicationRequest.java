package com.jobagent.dto;

import com.jobagent.entity.enums.ApplicationType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;

public record PrepareApplicationRequest(
        @NotNull(message = "jobId is required")
        Long jobId,

        Long resumeId,

        List<String> screeningQuestions,

        Map<String, String> additionalAnswers,

        ApplicationType applicationType,

        @Size(max = 1024)
        String companyCareerUrl
) {
    public PrepareApplicationRequest(
            Long jobId,
            Long resumeId,
            List<String> screeningQuestions,
            Map<String, String> additionalAnswers) {
        this(jobId, resumeId, screeningQuestions, additionalAnswers, null, null);
    }
}
