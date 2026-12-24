package com.jobagent.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record JobSearchRequest(
        @NotBlank(message = "Search title/role is required")
        @Size(max = 150)
        String title,

        @Size(max = 150)
        String location,

        @Min(0)
        @Max(50)
        Integer experienceYears,

        @Min(1)
        @Max(25)
        Integer maxResults
) {
}
