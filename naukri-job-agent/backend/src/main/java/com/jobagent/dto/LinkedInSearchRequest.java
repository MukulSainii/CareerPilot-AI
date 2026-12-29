package com.jobagent.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LinkedInSearchRequest(
        @NotBlank(message = "Boolean search query is required")
        @Size(max = 1000, message = "Boolean search query cannot exceed 1000 characters")
        String booleanQuery,

        @Valid
        LinkedInSearchFilter filter,

        @Min(value = 1, message = "Page must be at least 1")
        Integer page,

        @Min(value = 1, message = "Max results must be at least 1")
        @Max(value = 50, message = "Max results cannot exceed 50")
        Integer maxResults,

        Boolean runAiAnalysis
) {
    public LinkedInSearchRequest {
        if (page == null || page < 1) {
            page = 1;
        }
        if (maxResults == null || maxResults < 1) {
            maxResults = 10;
        }
        if (filter == null) {
            filter = new LinkedInSearchFilter(null, null, null, null, null, null, null, null);
        }
        if (runAiAnalysis == null) {
            runAiAnalysis = Boolean.TRUE;
        }
    }
}
