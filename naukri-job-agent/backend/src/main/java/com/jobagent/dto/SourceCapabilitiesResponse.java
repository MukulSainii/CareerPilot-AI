package com.jobagent.dto;

import java.util.List;

public record SourceCapabilitiesResponse(
        String providerId,
        String providerDisplayName,
        boolean configured,
        boolean liveSearchAvailable,
        boolean supportsSearchTypePosts,
        boolean supportsSearchTypeJobs,
        boolean supportsSearchTypeGroups,
        List<String> supportedContentTypes,
        boolean supportsDateFilter,
        boolean supportsCustomDateRange,
        boolean supportsPostedByFilter,
        List<String> supportedPostedByValues,
        boolean supportsLocationFilter,
        boolean supportsNativeExperienceFilter,
        boolean experienceAppliedAsPostFilter,
        String complianceNote,
        String configurationHint
) {
}
