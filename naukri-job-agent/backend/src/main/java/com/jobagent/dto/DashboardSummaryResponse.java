package com.jobagent.dto;

public record DashboardSummaryResponse(
        long totalJobsFound,
        long matchingJobs,
        long shortlistedJobs,
        long pendingApprovals,
        long applicationsSubmitted,
        long rejectedApplications,
        long totalResumes,
        int minimumMatchScore
) {
}
