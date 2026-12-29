package com.jobagent.dto;

import com.jobagent.entity.enums.DatePostedFilter;
import com.jobagent.entity.enums.LinkedInContentType;
import com.jobagent.entity.enums.LinkedInSearchType;
import com.jobagent.entity.enums.PostedByFilter;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public record LinkedInSearchConfigurationRequest(
        @NotBlank(message = "Configuration name is required")
        @Size(max = 150, message = "Name cannot exceed 150 characters")
        String name,

        @NotBlank(message = "Boolean query is required")
        @Size(max = 1000, message = "Boolean query cannot exceed 1000 characters")
        String booleanQuery,

        LinkedInSearchType searchType,
        LinkedInContentType contentType,
        DatePostedFilter datePosted,
        LocalDate customDateFrom,
        LocalDate customDateTo,
        PostedByFilter postedBy,
        List<String> locations,

        @Min(0) @Max(50)
        Integer experienceMin,

        @Min(0) @Max(50)
        Integer experienceMax,

        Boolean isDefault
) {
    public LinkedInSearchConfigurationRequest {
        if (contentType == null) {
            contentType = searchType == LinkedInSearchType.JOBS
                    ? LinkedInContentType.JOBS
                    : LinkedInContentType.ALL;
        }
        if (searchType == null) {
            searchType = contentType == LinkedInContentType.JOBS
                    ? LinkedInSearchType.JOBS
                    : LinkedInSearchType.POSTS;
        }
        if (datePosted == null) {
            datePosted = DatePostedFilter.PAST_WEEK;
        }
        if (postedBy == null) {
            postedBy = PostedByFilter.ANYONE;
        }
        if (locations == null || locations.isEmpty()) {
            locations = List.of("India");
        }
        if (isDefault == null) {
            isDefault = Boolean.FALSE;
        }
    }
}
