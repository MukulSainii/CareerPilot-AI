package com.jobagent.dto;

import com.jobagent.entity.enums.DatePostedFilter;
import com.jobagent.entity.enums.LinkedInSearchType;
import com.jobagent.entity.enums.PostedByFilter;

import java.time.LocalDate;
import java.util.List;

public record LinkedInSearchFilter(
        LinkedInSearchType searchType,
        DatePostedFilter datePosted,
        LocalDate customDateFrom,
        LocalDate customDateTo,
        PostedByFilter postedBy,
        List<String> locations,
        Integer experienceMin,
        Integer experienceMax
) {
    public LinkedInSearchFilter {
        if (searchType == null) {
            searchType = LinkedInSearchType.POSTS;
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
}
