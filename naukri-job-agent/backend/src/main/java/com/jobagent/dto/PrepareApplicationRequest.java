package com.jobagent.dto;

import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.Map;

public record PrepareApplicationRequest(
        @NotNull(message = "jobId is required")
        Long jobId,

        Long resumeId,

        List<String> screeningQuestions,

        Map<String, String> additionalAnswers
) {
}
