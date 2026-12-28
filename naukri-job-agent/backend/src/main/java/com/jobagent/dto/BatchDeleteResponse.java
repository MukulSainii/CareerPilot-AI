package com.jobagent.dto;

import java.util.List;

public record BatchDeleteResponse(
        int requestedCount,
        int deletedCount,
        int skippedCount,
        List<Long> deletedIds,
        List<String> messages
) {
}
