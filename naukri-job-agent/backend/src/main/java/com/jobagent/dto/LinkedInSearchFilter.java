package com.jobagent.dto;

import com.jobagent.entity.enums.DatePostedFilter;
import com.jobagent.entity.enums.LinkedInContentType;
import com.jobagent.entity.enums.LinkedInSearchType;
import com.jobagent.entity.enums.PostedByFilter;

import java.time.LocalDate;
import java.util.List;

public record LinkedInSearchFilter(
        LinkedInSearchType searchType,
        LinkedInContentType contentType,
        DatePostedFilter datePosted,
        LocalDate customDateFrom,
        LocalDate customDateTo,
        PostedByFilter postedBy,
        List<String> locations,
        Integer experienceMin,
        Integer experienceMax
) {
    public LinkedInSearchFilter {
        if (contentType == null) {
            if (searchType == LinkedInSearchType.JOBS) {
                contentType = LinkedInContentType.JOBS;
            } else {
                contentType = LinkedInContentType.ALL;
            }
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
    }

    /**
     * Backward-compatible constructor preserving existing 8-argument callers.
     */
    public LinkedInSearchFilter(
            LinkedInSearchType searchType,
            DatePostedFilter datePosted,
            LocalDate customDateFrom,
            LocalDate customDateTo,
            PostedByFilter postedBy,
            List<String> locations,
            Integer experienceMin,
            Integer experienceMax) {
        this(searchType, null, datePosted, customDateFrom, customDateTo, postedBy, locations, experienceMin, experienceMax);
    }
}
