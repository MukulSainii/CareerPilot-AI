package com.jobagent.service;

import com.jobagent.dto.ApplicationResponse;
import com.jobagent.dto.ApprovalRequest;
import com.jobagent.dto.AuditLogResponse;
import com.jobagent.dto.BatchApprovalRequest;
import com.jobagent.dto.BatchOperationResponse;
import com.jobagent.entity.ApplicationApproval;
import com.jobagent.entity.ApplicationAuditLog;
import com.jobagent.entity.JobApplication;
import com.jobagent.entity.enums.ApplicationStatus;
import com.jobagent.entity.enums.ApprovalStatus;
import com.jobagent.exception.ApprovalViolationException;
import com.jobagent.exception.ResourceNotFoundException;
import com.jobagent.repository.ApplicationAuditLogRepository;
import com.jobagent.repository.ApplicationRepository;
import com.jobagent.repository.ApprovalRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Enforces explicit, version-bound, per-application human approval and rejection rules.
 */
@Service
public class ApplicationApprovalService {

    private static final Logger log = LoggerFactory.getLogger(ApplicationApprovalService.class);

    private final ApplicationRepository applicationRepository;
    private final ApprovalRepository approvalRepository;
    private final ApplicationAuditLogRepository auditLogRepository;
    private final ApplicationPreparationService preparationService;

    public ApplicationApprovalService(
            ApplicationRepository applicationRepository,
            ApprovalRepository approvalRepository,
            ApplicationAuditLogRepository auditLogRepository,
            ApplicationPreparationService preparationService) {
        this.applicationRepository = applicationRepository;
        this.approvalRepository = approvalRepository;
        this.auditLogRepository = auditLogRepository;
        this.preparationService = preparationService;
    }

    @Transactional
    public ApplicationResponse approveApplication(Long applicationId, ApprovalRequest request) {
        JobApplication application = applicationRepository.findByIdForUpdate(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + applicationId));

        validateJobBinding(application, request.jobId());
        validateVersionBinding(application, request.applicationVersion());

        if (application.getApplicationStatus() == ApplicationStatus.APPLIED) {
            throw new ApprovalViolationException("Application has already been submitted.");
        }
        if (application.getApplicationStatus() == ApplicationStatus.REJECTED) {
            throw new ApprovalViolationException(
                    "Rejected application cannot be approved directly. Re-prepare the application first.");
        }
        if (application.getApplicationStatus() != ApplicationStatus.PENDING_APPROVAL) {
            throw new ApprovalViolationException(
                    "Application must be in PENDING_APPROVAL status to be approved (current: "
                            + application.getApplicationStatus() + ").");
        }

        Instant now = Instant.now();
        ApplicationApproval approval = new ApplicationApproval();
        approval.setApplication(application);
        approval.setApprovalStatus(ApprovalStatus.APPROVED);
        approval.setApprovedAt(now);
        approval.setApplicationVersion(application.getApplicationVersion());
        approvalRepository.save(approval);

        application.setApprovalStatus(ApprovalStatus.APPROVED);
        application.setApplicationStatus(ApplicationStatus.APPROVED);
        JobApplication saved = applicationRepository.save(application);

        String details = "Explicitly approved application v" + saved.getApplicationVersion()
                + " for job id=" + saved.getJob().getId()
                + " ('" + saved.getJob().getTitle() + "' at '" + saved.getJob().getCompanyName() + "')."
                + (request.reason() != null && !request.reason().isBlank() ? " Note: " + request.reason().trim() : "");
        auditLogRepository.save(new ApplicationAuditLog(saved, "APPROVED", details));

        log.info("Approved application id={} version={} jobId={}",
                saved.getId(), saved.getApplicationVersion(), saved.getJob().getId());
        return preparationService.toResponse(saved);
    }

    @Transactional
    public BatchOperationResponse approveBatch(BatchApprovalRequest request) {
        List<ApplicationResponse> approved = new ArrayList<>();
        List<String> messages = new ArrayList<>();
        int skipped = 0;

        for (BatchApprovalRequest.ApprovalTarget target : request.targets()) {
            try {
                ApplicationResponse response = approveApplication(
                        target.applicationId(),
                        new ApprovalRequest(target.applicationVersion(), target.jobId(), request.reason())
                );
                approved.add(response);
            } catch (ApprovalViolationException | ResourceNotFoundException ex) {
                skipped++;
                messages.add("Application " + target.applicationId() + " skipped: " + ex.getMessage());
            }
        }

        return new BatchOperationResponse(
                request.targets().size(),
                approved.size(),
                skipped,
                messages,
                approved
        );
    }

    @Transactional
    public ApplicationResponse rejectApplication(Long applicationId, ApprovalRequest request) {
        JobApplication application = applicationRepository.findByIdForUpdate(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + applicationId));

        validateJobBinding(application, request.jobId());
        validateVersionBinding(application, request.applicationVersion());

        if (application.getApplicationStatus() == ApplicationStatus.APPLIED) {
            throw new ApprovalViolationException("Already submitted application cannot be rejected.");
        }

        Instant now = Instant.now();
        ApplicationApproval rejection = new ApplicationApproval();
        rejection.setApplication(application);
        rejection.setApprovalStatus(ApprovalStatus.REJECTED);
        rejection.setRejectedAt(now);
        rejection.setApplicationVersion(application.getApplicationVersion());
        approvalRepository.save(rejection);

        application.setApprovalStatus(ApprovalStatus.REJECTED);
        application.setApplicationStatus(ApplicationStatus.REJECTED);
        JobApplication saved = applicationRepository.save(application);

        String details = "Explicitly rejected application v" + saved.getApplicationVersion()
                + " for job id=" + saved.getJob().getId() + "."
                + (request.reason() != null && !request.reason().isBlank() ? " Reason: " + request.reason().trim() : "");
        auditLogRepository.save(new ApplicationAuditLog(saved, "REJECTED", details));

        log.info("Rejected application id={} version={} jobId={}",
                saved.getId(), saved.getApplicationVersion(), saved.getJob().getId());
        return preparationService.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<AuditLogResponse> getAuditLogs(Long applicationId) {
        if (!applicationRepository.existsById(applicationId)) {
            throw new ResourceNotFoundException("Application not found with id: " + applicationId);
        }
        return auditLogRepository.findByApplicationIdOrderByCreatedAtAsc(applicationId).stream()
                .map(entry -> new AuditLogResponse(
                        entry.getId(),
                        entry.getApplication().getId(),
                        entry.getAction(),
                        entry.getActionDetails(),
                        entry.getCreatedAt()
                ))
                .toList();
    }

    void validateJobBinding(JobApplication application, Long requestedJobId) {
        if (requestedJobId != null && !application.getJob().getId().equals(requestedJobId)) {
            auditLogRepository.save(new ApplicationAuditLog(
                    application,
                    "APPROVAL_SCOPE_MISMATCH",
                    "Blocked cross-job request: application belongs to job id=" + application.getJob().getId()
                            + ", caller supplied job id=" + requestedJobId
            ));
            throw new ApprovalViolationException(
                    "Approval mismatch: this approval request references a different job.");
        }
    }

    void validateVersionBinding(JobApplication application, Integer requestedVersion) {
        if (requestedVersion == null || !application.getApplicationVersion().equals(requestedVersion)) {
            throw new ApprovalViolationException(
                    "Approval version mismatch: expected version " + application.getApplicationVersion()
                            + " but received " + requestedVersion + ".");
        }
    }
}
