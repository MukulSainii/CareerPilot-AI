package com.jobagent.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.Map;

public record PreferenceDto(
        @NotEmpty(message = "At least one target role is required")
        List<String> targetRoles,

        @NotEmpty(message = "At least one skill is required")
        List<String> skills,

        @NotEmpty(message = "At least one preferred location is required")
        List<String> preferredLocations,

        @NotNull
        @Min(0)
        @Max(50)
        Integer minimumExperience,

        @NotNull
        @Min(0)
        @Max(50)
        Integer maximumExperience,

        @NotNull
        @Min(0)
        @Max(100)
        Integer minimumMatchScore,

        @NotNull
        Boolean approvalRequired,

        Map<String, String> savedProfileAnswers
) {
}
