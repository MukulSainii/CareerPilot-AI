package com.jobagent.service.linkedin;

import com.jobagent.dto.LinkedInSearchFilter;
import com.jobagent.dto.SourceCapabilitiesResponse;
import com.jobagent.entity.enums.LinkedInContentType;

import java.time.LocalDate;
import java.util.List;
import java.util.function.BooleanSupplier;

/**
 * Provider abstraction for discovering permitted public LinkedIn hiring posts.
 * Implementations MUST comply with LinkedIn terms and applicable privacy rules:
 * no login bypass, no CAPTCHA circumvention, no unauthorized session cookies,
 * and no scraping of private profiles or restricted contact information.
 */
public interface LinkedInPostSearchProvider {

    String getProviderId();

    boolean isConfigured();

    SourceCapabilitiesResponse getCapabilities();

    ProviderSearchResult search(
            String booleanQuery,
            LinkedInSearchFilter filter,
            int page,
            int maxResults,
            BooleanSupplier cancelled
    );

    record DiscoveredPost(
            String sourcePostId,
            String postUrl,
            String content,
            LocalDate postedDate,
            String authorName,
            String authorProfileUrl,
            String authorDesignation,
            String companyName,
            LinkedInContentType contentType
    ) {
        public DiscoveredPost(
                String sourcePostId,
                String postUrl,
                String content,
                LocalDate postedDate,
                String authorName,
                String authorProfileUrl,
                String authorDesignation,
                String companyName) {
            this(sourcePostId, postUrl, content, postedDate, authorName, authorProfileUrl, authorDesignation, companyName, null);
        }
    }

    record ProviderSearchResult(
            boolean success,
            boolean rateLimited,
            boolean cancelled,
            int pagesFetched,
            String message,
            List<DiscoveredPost> posts
    ) {
    }
}
