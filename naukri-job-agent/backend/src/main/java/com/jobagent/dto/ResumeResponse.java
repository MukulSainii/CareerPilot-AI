package com.jobagent.dto;

import com.jobagent.entity.enums.ResumeType;

import java.time.Instant;

public record ResumeResponse(
        Long id,
        String originalFileName,
        ResumeType resumeType,
        Boolean isOriginal,
        Integer versionNumber,
        String extractedText,
        ResumeParsedData parsedData,
        Instant createdAt
) {
}
