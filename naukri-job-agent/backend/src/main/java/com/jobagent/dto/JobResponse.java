package com.jobagent.dto;

import com.jobagent.entity.enums.JobSource;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record JobResponse(
        Long id,
        String externalJobId,
        String title,
        String companyName,
        String location,
        Integer experienceMin,
        Integer experienceMax,
        BigDecimal salaryMin,
        BigDecimal salaryMax,
        String jobDescription,
        String jobUrl,
        LocalDate postedDate,
        JobSource source,
        List<String> extractedSkills,
        Instant createdAt
) {
}
