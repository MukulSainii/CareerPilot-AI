package com.jobagent.controller;

import com.jobagent.dto.DashboardSummaryResponse;
import com.jobagent.service.ApplicationTrackingService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final ApplicationTrackingService trackingService;

    public DashboardController(ApplicationTrackingService trackingService) {
        this.trackingService = trackingService;
    }

    @GetMapping("/summary")
    public ResponseEntity<DashboardSummaryResponse> getSummary() {
        return ResponseEntity.ok(trackingService.getDashboardSummary());
    }
}
