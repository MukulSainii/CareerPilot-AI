package com.jobagent.service;

import com.jobagent.browser.BrowserAutomationService;
import com.jobagent.dto.ApplicationResponse;
import com.jobagent.dto.SubmitApplicationRequest;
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

/**
 * Enforces mandatory backend-level approval verification and duplicate submission prevention
 * using pessimistic row locking + explicit version-bound approval records.
 */
@Service
public class ApplicationSubmissionService {

    private static final Logger log = LoggerFactory.getLogger(ApplicationSubmissionService.class);

    private final ApplicationRepository applicationRepository;
    private final ApprovalRepository approvalRepository;
    private final ApplicationAuditLogRepository auditLogRepository;
    private final ApplicationPreparationService preparationService;
    private final BrowserAutomationService browserAutomationService;

    public ApplicationSubmissionService(
            ApplicationRepository applicationRepository,
            ApprovalRepository approvalRepository,
            ApplicationAuditLogRepository auditLogRepository,
            ApplicationPreparationService preparationService,
            BrowserAutomationService browserAutomationService) {
        this.applicationRepository = applicationRepository;
        this.approvalRepository = approvalRepository;
        this.auditLogRepository = auditLogRepository;
        this.preparationService = preparationService;
        this.browserAutomationService = browserAutomationService;
    }

    @Transactional
    public ApplicationResponse submitApplication(Long applicationId, SubmitApplicationRequest request) {
        // Pessimistic write lock prevents concurrent duplicate submissions
        JobApplication application = applicationRepository.findByIdForUpdate(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + applicationId));

        if (request != null && request.jobId() != null
                && !application.getJob().getId().equals(request.jobId())) {
            auditLogRepository.save(new ApplicationAuditLog(
                    application,
                    "SUBMISSION_BLOCKED",
                    "Blocked cross-job submission attempt: expected jobId=" + application.getJob().getId()
                            + ", received jobId=" + request.jobId()
            ));
            throw new ApprovalViolationException(
                    "Cross-job submission blocked: approval for one job cannot authorize another job.");
        }

        if (application.getApplicationStatus() == ApplicationStatus.APPLIED) {
            auditLogRepository.save(new ApplicationAuditLog(
                    application,
                    "DUPLICATE_SUBMISSION_BLOCKED",
                    "Blocked duplicate submission attempt for already applied job id=" + application.getJob().getId()
            ));
            throw new ApprovalViolationException(
                    "Duplicate submission blocked: this application has already been submitted.");
        }

        if (application.getApplicationStatus() == ApplicationStatus.REJECTED
                || application.getApprovalStatus() == ApprovalStatus.REJECTED) {
            auditLogRepository.save(new ApplicationAuditLog(
                    application,
                    "SUBMISSION_BLOCKED",
                    "Blocked submission attempt for rejected application v" + application.getApplicationVersion()
            ));
            throw new ApprovalViolationException(
                    "Rejected application cannot be submitted.");
        }

        if (request != null && request.applicationVersion() != null
                && !application.getApplicationVersion().equals(request.applicationVersion())) {
            auditLogRepository.save(new ApplicationAuditLog(
                    application,
                    "SUBMISSION_BLOCKED",
                    "Blocked version-mismatched submission: current v" + application.getApplicationVersion()
                            + ", requested v" + request.applicationVersion()
            ));
            throw new ApprovalViolationException(
                    "Application version mismatch: approval must match current version v"
                            + application.getApplicationVersion() + ".");
        }

        if (application.getApprovalStatus() != ApprovalStatus.APPROVED
                || application.getApplicationStatus() != ApplicationStatus.APPROVED) {
            auditLogRepository.save(new ApplicationAuditLog(
                    application,
                    "SUBMISSION_BLOCKED",
                    "Blocked unapproved submission attempt (status=" + application.getApplicationStatus()
                            + ", approval=" + application.getApprovalStatus() + ")."
            ));
            throw new ApprovalViolationException(
                    "Submission blocked: explicit human approval is required before submitting this application.");
        }

        // Cross-check the immutable application_approvals table for THIS exact application & version
        boolean hasMatchingApprovalRecord = approvalRepository
                .findByApplicationIdAndApplicationVersionAndApprovalStatus(
                        application.getId(),
                        application.getApplicationVersion(),
                        ApprovalStatus.APPROVED
                )
                .isPresent();

        if (!hasMatchingApprovalRecord) {
            auditLogRepository.save(new ApplicationAuditLog(
                    application,
                    "SUBMISSION_BLOCKED",
                    "Missing explicit approval record for application v" + application.getApplicationVersion()
            ));
            throw new ApprovalViolationException(
                    "Submission blocked: no matching approval record exists for version v"
                            + application.getApplicationVersion() + ".");
        }

        String manualRef = request != null && request.manualSubmissionReference() != null
                ? request.manualSubmissionReference().trim()
                : "";

        if (!manualRef.isEmpty()) {
            application.setApplicationStatus(ApplicationStatus.APPLIED);
            application.setAppliedAt(Instant.now());
            application.setSubmissionReference(manualRef);
            JobApplication saved = applicationRepository.save(application);
            auditLogRepository.save(new ApplicationAuditLog(
                    saved,
                    "APPLIED",
                    "Recorded confirmed submission for v" + saved.getApplicationVersion()
                            + " with reference: " + manualRef
            ));
            log.info("Marked application id={} version={} as APPLIED (ref={})",
                    saved.getId(), saved.getApplicationVersion(), manualRef);
            return preparationService.toResponse(saved);
        }

        if (!browserAutomationService.isEnabled()) {
            auditLogRepository.save(new ApplicationAuditLog(
                    application,
                    "SUBMISSION_MANUAL_REQUIRED",
                    "Automated submission is disabled. User must submit manually on Naukri and confirm with reference ID."
            ));
            throw new ApprovalViolationException(
                    "Automated submission is disabled to protect your account. "
                            + "Submit manually on Naukri, then confirm here by providing a submission reference.");
        }

        // When browser automation is explicitly enabled, do not falsely report APPLIED without verified receipt
        auditLogRepository.save(new ApplicationAuditLog(
                application,
                "SUBMISSION_MANUAL_REQUIRED",
                "Submission result requires manual verification on Naukri. Stopping safely without marking APPLIED."
        ));
        throw new ApprovalViolationException(
                "Final submission requires manual verification on Naukri. "
                        + "Once confirmed, resubmit with your submission reference to record it as APPLIED.");
    }
}
