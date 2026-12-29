package com.jobagent.dto;

import com.jobagent.entity.enums.DatePostedFilter;
import com.jobagent.entity.enums.LinkedInContentType;
import com.jobagent.entity.enums.LinkedInSearchType;
import com.jobagent.entity.enums.PostedByFilter;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record LinkedInSearchConfigurationResponse(
        Long id,
        String name,
        String booleanQuery,
        LinkedInSearchType searchType,
        LinkedInContentType contentType,
        DatePostedFilter datePosted,
        LocalDate customDateFrom,
        LocalDate customDateTo,
        PostedByFilter postedBy,
        List<String> locations,
        Integer experienceMin,
        Integer experienceMax,
        Boolean isDefault,
        Instant createdAt,
        Instant updatedAt
) {
}
