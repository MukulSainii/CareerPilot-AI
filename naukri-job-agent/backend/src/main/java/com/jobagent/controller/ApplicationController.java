package com.jobagent.controller;

import com.jobagent.dto.ApplicationResponse;
import com.jobagent.dto.ApplicationTypeUpdateRequest;
import com.jobagent.dto.ApplyAllResultResponse;
import com.jobagent.dto.ApprovalRequest;
import com.jobagent.dto.AuditLogResponse;
import com.jobagent.dto.BatchApprovalRequest;
import com.jobagent.dto.BatchOperationResponse;
import com.jobagent.dto.BatchPrepareRequest;
import com.jobagent.dto.ConfirmManualSubmissionRequest;
import com.jobagent.dto.PrepareApplicationRequest;
import com.jobagent.dto.StatusHistoryResponse;
import com.jobagent.dto.SubmitApplicationRequest;
import com.jobagent.dto.TrackingStatusUpdateRequest;
import com.jobagent.entity.enums.ApplicationTrackingStatus;
import com.jobagent.entity.enums.ApplicationType;
import com.jobagent.service.ApplicationApprovalService;
import com.jobagent.service.ApplicationPreparationService;
import com.jobagent.service.ApplicationSubmissionService;
import com.jobagent.service.ApplicationTrackingService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/applications")
public class ApplicationController {

    private final ApplicationPreparationService preparationService;
    private final ApplicationApprovalService approvalService;
    private final ApplicationSubmissionService submissionService;
    private final ApplicationTrackingService trackingService;

    public ApplicationController(
            ApplicationPreparationService preparationService,
            ApplicationApprovalService approvalService,
            ApplicationSubmissionService submissionService,
            ApplicationTrackingService trackingService) {
        this.preparationService = preparationService;
        this.approvalService = approvalService;
        this.submissionService = submissionService;
        this.trackingService = trackingService;
    }

    @PostMapping("/prepare")
    public ResponseEntity<ApplicationResponse> prepareApplication(
            @Valid @RequestBody PrepareApplicationRequest request) {
        ApplicationResponse prepared = preparationService.prepareApplication(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(prepared);
    }

    @PostMapping("/batch-prepare")
    public ResponseEntity<BatchOperationResponse> batchPrepare(
            @Valid @RequestBody BatchPrepareRequest request) {
        return ResponseEntity.ok(preparationService.prepareBatch(request));
    }

    @PostMapping("/fill-missing")
    public ResponseEntity<BatchOperationResponse> fillMissingForAllPending(
            @RequestBody Map<String, String> answers) {
        return ResponseEntity.ok(preparationService.fillMissingForAllPending(answers));
    }

    @PostMapping("/batch-approve")
    public ResponseEntity<BatchOperationResponse> batchApprove(
            @Valid @RequestBody BatchApprovalRequest request) {
        return ResponseEntity.ok(approvalService.approveBatch(request));
    }

    @PostMapping("/apply-all")
    public ResponseEntity<ApplyAllResultResponse> applyAllApproved() {
        return ResponseEntity.ok(submissionService.applyAllApproved());
    }

    @GetMapping
    public ResponseEntity<List<ApplicationResponse>> listApplications() {
        return ResponseEntity.ok(preparationService.listAllApplications());
    }

    @GetMapping("/pending")
    public ResponseEntity<List<ApplicationResponse>> listPendingApprovals() {
        return ResponseEntity.ok(preparationService.listPendingApprovals());
    }

    @GetMapping("/ai-queue")
    public ResponseEntity<List<ApplicationResponse>> listAiQueue() {
        return ResponseEntity.ok(preparationService.listAiQueueApplications());
    }

    @GetMapping("/manual-queue")
    public ResponseEntity<List<ApplicationResponse>> listManualQueue() {
        return ResponseEntity.ok(preparationService.listManualQueueApplications());
    }

    @GetMapping("/applied")
    public ResponseEntity<List<ApplicationResponse>> listAppliedApplications(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) ApplicationType applicationType,
            @RequestParam(required = false) ApplicationTrackingStatus trackingStatus,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return ResponseEntity.ok(
                trackingService.listAppliedApplications(search, applicationType, trackingStatus, fromDate, toDate)
        );
    }

    @GetMapping(value = "/export", produces = "text/csv")
    public ResponseEntity<byte[]> exportApplicationsCsv() {
        String csv = trackingService.exportApplicationsAsCsv();
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename("job-applications.csv", StandardCharsets.UTF_8)
                .build();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .body(csv.getBytes(StandardCharsets.UTF_8));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApplicationResponse> getApplication(@PathVariable Long id) {
        return ResponseEntity.ok(preparationService.getApplicationById(id));
    }

    @PostMapping("/{id}/approve")
    public ResponseEntity<ApplicationResponse> approveApplication(
            @PathVariable Long id,
            @Valid @RequestBody ApprovalRequest request) {
        return ResponseEntity.ok(approvalService.approveApplication(id, request));
    }

    @PostMapping("/{id}/reject")
    public ResponseEntity<ApplicationResponse> rejectApplication(
            @PathVariable Long id,
            @Valid @RequestBody ApprovalRequest request) {
        return ResponseEntity.ok(approvalService.rejectApplication(id, request));
    }

    @PostMapping("/{id}/submit")
    public ResponseEntity<ApplicationResponse> submitApplication(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) SubmitApplicationRequest request) {
        return ResponseEntity.ok(submissionService.submitApplication(id, request));
    }

    @PostMapping("/{id}/confirm-manual")
    public ResponseEntity<ApplicationResponse> confirmManualSubmission(
            @PathVariable Long id,
            @Valid @RequestBody ConfirmManualSubmissionRequest request) {
        return ResponseEntity.ok(submissionService.confirmManualSubmission(id, request));
    }

    @PatchMapping("/{id}/application-type")
    public ResponseEntity<ApplicationResponse> updateApplicationType(
            @PathVariable Long id,
            @Valid @RequestBody ApplicationTypeUpdateRequest request) {
        return ResponseEntity.ok(preparationService.updateApplicationType(id, request));
    }

    @PatchMapping("/{id}/tracking-status")
    public ResponseEntity<ApplicationResponse> updateTrackingStatus(
            @PathVariable Long id,
            @Valid @RequestBody TrackingStatusUpdateRequest request) {
        return ResponseEntity.ok(trackingService.updateTrackingStatus(id, request));
    }

    @GetMapping("/{id}/status-history")
    public ResponseEntity<List<StatusHistoryResponse>> getStatusHistory(@PathVariable Long id) {
        return ResponseEntity.ok(trackingService.getStatusHistory(id));
    }

    @GetMapping("/{id}/audit-logs")
    public ResponseEntity<List<AuditLogResponse>> getAuditLogs(@PathVariable Long id) {
        return ResponseEntity.ok(approvalService.getAuditLogs(id));
    }
}
