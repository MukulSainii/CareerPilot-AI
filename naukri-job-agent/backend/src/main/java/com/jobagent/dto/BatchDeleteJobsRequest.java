package com.jobagent.dto;

import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public record BatchDeleteJobsRequest(
        @NotEmpty(message = "jobIds must not be empty")
        List<Long> jobIds
) {
}
