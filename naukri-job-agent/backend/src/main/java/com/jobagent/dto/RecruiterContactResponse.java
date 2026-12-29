package com.jobagent.dto;

import com.jobagent.entity.enums.JobSource;

import java.time.Instant;

public record RecruiterContactResponse(
        Long id,
        String name,
        String linkedinProfileUrl,
        String designation,
        String companyName,
        String email,
        String phone,
        JobSource source,
        String sourcePostUrl,
        Boolean emailValid,
        Boolean phoneValid,
        Instant createdAt
) {
}
