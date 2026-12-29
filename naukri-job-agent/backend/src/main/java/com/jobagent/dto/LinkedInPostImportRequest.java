package com.jobagent.dto;

import com.jobagent.entity.enums.JobSource;
import com.jobagent.entity.enums.LinkedInContentType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record LinkedInPostImportRequest(
        @Size(max = 1024)
        String postUrl,

        @Size(max = 150)
        String sourcePostId,

        @NotBlank(message = "Post content is required")
        @Size(max = 30000, message = "Post content cannot exceed 30000 characters")
        String content,

        LocalDate postedDate,

        @Size(max = 255)
        String authorName,

        @Size(max = 1024)
        String authorProfileUrl,

        @Size(max = 255)
        String authorDesignation,

        @Size(max = 255)
        String companyName,

        @Size(max = 1000)
        String searchQuery,

        JobSource source,

        LinkedInContentType contentType,

        Boolean runAiAnalysis
) {
    public LinkedInPostImportRequest {
        if (source == null) {
            source = JobSource.LINKEDIN;
        }
        if (contentType == LinkedInContentType.ALL) {
            contentType = null;
        }
        if (runAiAnalysis == null) {
            runAiAnalysis = Boolean.TRUE;
        }
    }
}
