package com.jobagent.dto;

public record DashboardSummaryResponse(
        long totalJobsFound,
        long matchingJobs,
        long shortlistedJobs,
        long pendingApprovals,
        long applicationsSubmitted,
        long rejectedApplications,
        long totalResumes,
        int minimumMatchScore,
        long pendingAiApplications,
        long manualApplicationsPending,
        long successfullyApplied,
        long trackingShortlisted,
        long interviewsScheduled,
        long offersReceived,
        long trackingRejected,
        long failedApplications
) {
}
