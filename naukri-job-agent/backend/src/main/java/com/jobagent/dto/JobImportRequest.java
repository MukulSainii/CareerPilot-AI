package com.jobagent.dto;

import com.jobagent.entity.enums.JobSource;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record JobImportRequest(
        @Size(max = 150)
        String externalJobId,

        @NotBlank(message = "Job title is required")
        @Size(max = 255)
        String title,

        @NotBlank(message = "Company name is required")
        @Size(max = 255)
        String companyName,

        @Size(max = 255)
        String location,

        @Min(0)
        @Max(50)
        Integer experienceMin,

        @Min(0)
        @Max(50)
        Integer experienceMax,

        @DecimalMin("0.0")
        BigDecimal salaryMin,

        @DecimalMin("0.0")
        BigDecimal salaryMax,

        @NotBlank(message = "Job description is required")
        String jobDescription,

        @Size(max = 1024)
        String jobUrl,

        LocalDate postedDate,

        JobSource source
) {
}
