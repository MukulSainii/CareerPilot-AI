package com.jobagent.dto;

import com.jobagent.entity.enums.ApplicationTrackingStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record TrackingStatusUpdateRequest(
        @NotNull(message = "trackingStatus is required")
        ApplicationTrackingStatus trackingStatus,

        @Size(max = 2000)
        String notes,

        @Size(max = 60)
        String updatedBy
) {
}
