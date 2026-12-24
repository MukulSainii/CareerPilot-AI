package com.jobagent.exception;

import java.time.Instant;
import java.util.Map;

public record ApiErrorResponse(
        int status,
        String error,
        String message,
        Map<String, String> fieldErrors,
        Instant timestamp
) {
    public ApiErrorResponse(int status, String error, String message) {
        this(status, error, message, Map.of(), Instant.now());
    }
}
