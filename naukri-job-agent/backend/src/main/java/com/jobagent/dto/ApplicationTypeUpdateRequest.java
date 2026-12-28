package com.jobagent.dto;

import com.jobagent.entity.enums.ApplicationType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ApplicationTypeUpdateRequest(
        @NotNull(message = "applicationType is required")
        ApplicationType applicationType,

        @Size(max = 1024)
        String companyCareerUrl
) {
}
