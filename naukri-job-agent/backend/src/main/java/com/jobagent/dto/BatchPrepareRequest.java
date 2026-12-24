package com.jobagent.dto;

import jakarta.validation.constraints.NotEmpty;

import java.util.List;
import java.util.Map;

public record BatchPrepareRequest(
        @NotEmpty(message = "Select at least one job to prepare")
        List<Long> jobIds,

        Long resumeId,

        Map<String, String> additionalAnswers
) {
}
