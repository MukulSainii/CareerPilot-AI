package com.jobagent.browser;

import com.jobagent.dto.JobImportRequest;
import com.jobagent.dto.JobSearchRequest;

import java.util.List;

/**
 * Abstraction for permitted browser automation.
 * Implementations must never bypass CAPTCHAs, login walls, rate limits, or website access controls.
 */
public interface BrowserAutomationService {

    boolean isEnabled();

    BrowserSearchResult searchJobs(JobSearchRequest request);

    default ManualLoginResult openManualLoginSession() {
        return new ManualLoginResult(false, "Manual login browser session is not supported by this provider.");
    }

    record BrowserSearchResult(
            boolean manualFallbackRequired,
            String message,
            List<JobImportRequest> jobs
    ) {
    }

    record ManualLoginResult(
            boolean launched,
            String message
    ) {
    }
}
