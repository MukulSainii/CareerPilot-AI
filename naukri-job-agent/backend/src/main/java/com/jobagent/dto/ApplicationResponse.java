package com.jobagent.dto;

import com.jobagent.entity.enums.ApplicationStatus;
import com.jobagent.entity.enums.ApprovalStatus;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public record ApplicationResponse(
        Long id,
        Long jobId,
        String jobTitle,
        String companyName,
        String location,
        String jobUrl,
        Long resumeId,
        String resumeFileName,
        Boolean resumeIsOriginal,
        Integer matchScore,
        ApplicationStatus applicationStatus,
        ApprovalStatus approvalStatus,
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
