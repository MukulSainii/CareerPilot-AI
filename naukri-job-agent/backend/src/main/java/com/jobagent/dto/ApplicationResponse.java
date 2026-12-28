package com.jobagent.dto;

import com.jobagent.entity.enums.ApplicationMethod;
import com.jobagent.entity.enums.ApplicationStatus;
import com.jobagent.entity.enums.ApplicationTrackingStatus;
import com.jobagent.entity.enums.ApplicationType;
import com.jobagent.entity.enums.ApprovalStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public record ApplicationResponse(
        Long id,
        Long jobId,
        String jobTitle,
        String companyName,
        String location,
        Integer experienceMin,
        Integer experienceMax,
        BigDecimal salaryMin,
        BigDecimal salaryMax,
        String jobDescription,
        String jobUrl,
        String companyCareerUrl,
        Long resumeId,
        String resumeFileName,
        Boolean resumeIsOriginal,
        Integer matchScore,
        ApplicationStatus applicationStatus,
        ApprovalStatus approvalStatus,
        ApplicationType applicationType,
        ApplicationMethod applicationMethod,
        ApplicationTrackingStatus trackingStatus,
        String trackingNotes,
        Integer applicationVersion,
        Map<String, String> preparedFields,
        List<String> missingFields,
        List<MissingFieldDetail> missingFieldDetails,
        Instant appliedAt,
        String submissionReference,
        String preparationMode,
        Instant createdAt,
        Instant updatedAt
) {
}
