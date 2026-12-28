package com.jobagent.service;

import com.jobagent.browser.BrowserAutomationService;
import com.jobagent.dto.ApplicationResponse;
import com.jobagent.dto.ApplyAllResultResponse;
import com.jobagent.dto.ConfirmManualSubmissionRequest;
import com.jobagent.dto.SubmitApplicationRequest;
import com.jobagent.entity.ApplicationAuditLog;
import com.jobagent.entity.ApplicationStatusHistory;
import com.jobagent.entity.JobApplication;
import com.jobagent.entity.enums.ApplicationMethod;
import com.jobagent.entity.enums.ApplicationStatus;
import com.jobagent.entity.enums.ApplicationTrackingStatus;
import com.jobagent.entity.enums.ApplicationType;
import com.jobagent.entity.enums.ApprovalStatus;
import com.jobagent.exception.ApprovalViolationException;
import com.jobagent.exception.ResourceNotFoundException;
import com.jobagent.repository.ApplicationAuditLogRepository;
import com.jobagent.repository.ApplicationRepository;
import com.jobagent.repository.ApplicationStatusHistoryRepository;
import com.jobagent.repository.ApprovalRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Enforces mandatory backend-level approval verification and duplicate submission prevention
 * using pessimistic row locking + explicit version-bound approval records.
 * Only genuinely verified submissions move to APPLIED and appear in the Applied Jobs page.
 */
@Service
public class ApplicationSubmissionService {

    private static final Logger log = LoggerFactory.getLogger(ApplicationSubmissionService.class);

    private final ApplicationRepository applicationRepository;
    private final ApprovalRepository approvalRepository;
    private final ApplicationAuditLogRepository auditLogRepository;
    private final ApplicationStatusHistoryRepository statusHistoryRepository;
    private final ApplicationPreparationService preparationService;
    private final BrowserAutomationService browserAutomationService;

    public ApplicationSubmissionService(
            ApplicationRepository applicationRepository,
            ApprovalRepository approvalRepository,
            ApplicationAuditLogRepository auditLogRepository,
            ApplicationStatusHistoryRepository statusHistoryRepository,
            ApplicationPreparationService preparationService,
            BrowserAutomationService browserAutomationService) {
        this.applicationRepository = applicationRepository;
        this.approvalRepository = approvalRepository;
        this.auditLogRepository = auditLogRepository;
        this.statusHistoryRepository = statusHistoryRepository;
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
            ApplicationMethod method = request.applicationMethod() != null
                    ? request.applicationMethod()
                    : ApplicationMethod.MANUAL;
            String updatedBy = method == ApplicationMethod.AI_AGENT ? "AI Agent" : "User";
            JobApplication saved = markAsApplied(
                    application,
                    method,
                    manualRef,
                    updatedBy,
                    "Confirmed submission recorded for v" + application.getApplicationVersion()
                            + " with reference: " + manualRef
            );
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

    /**
     * Moves an EXTERNAL_WEBSITE manual application to Applied Jobs ONLY after the user explicitly
     * confirms successful submission on the company career website.
     */
    @Transactional
    public ApplicationResponse confirmManualSubmission(Long applicationId, ConfirmManualSubmissionRequest request) {
        if (request == null || !request.confirmed()) {
            throw new IllegalArgumentException(
                    "Explicit confirmation is required before moving a manual application to Applied Jobs.");
        }

        JobApplication application = applicationRepository.findByIdForUpdate(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + applicationId));

        if (application.getApplicationStatus() == ApplicationStatus.APPLIED) {
            auditLogRepository.save(new ApplicationAuditLog(
                    application,
                    "DUPLICATE_SUBMISSION_BLOCKED",
                    "Blocked duplicate manual confirmation for already applied job id=" + application.getJob().getId()
            ));
            throw new ApprovalViolationException(
                    "Duplicate submission blocked: this application has already been moved to Applied Jobs.");
        }

        if (application.getApplicationStatus() == ApplicationStatus.REJECTED) {
            throw new ApprovalViolationException("Rejected application cannot be marked as applied.");
        }

        if (application.getApplicationType() != ApplicationType.EXTERNAL_WEBSITE) {
            throw new ApprovalViolationException(
                    "Only external website manual applications can use direct manual confirmation. "
                            + "Use the approval and submit workflow for AI Apply jobs.");
        }

        if (request.companyCareerUrl() != null && !request.companyCareerUrl().isBlank()) {
            application.setCompanyCareerUrl(request.companyCareerUrl().trim());
        }

        String reference = request.submissionReference() != null && !request.submissionReference().isBlank()
                ? request.submissionReference().trim()
                : "MANUAL-CONFIRMED";
        String notes = request.notes() != null && !request.notes().isBlank()
                ? request.notes().trim()
                : "User explicitly confirmed submission on external company website.";

        JobApplication saved = markAsApplied(
                application,
                ApplicationMethod.MANUAL,
                reference,
                "User",
                notes
        );
        return preparationService.toResponse(saved);
    }

    /**
     * Safely processes eligible approved AI applications while skipping external website jobs
     * and already applied jobs. Never marks an application APPLIED without verified submission.
     */
    @Transactional
    public ApplyAllResultResponse applyAllApproved() {
        List<JobApplication> all = applicationRepository.findAllByOrderByUpdatedAtDesc();
        List<ApplyAllResultResponse.ItemOutcome> outcomes = new ArrayList<>();

        int processed = 0;
        int applied = 0;
        int failed = 0;
        int needsAttention = 0;
        int skippedExternal = 0;
        int skippedAlreadyApplied = 0;

        for (JobApplication app : all) {
            if (app.getApplicationStatus() == ApplicationStatus.APPLIED) {
                skippedAlreadyApplied++;
                continue;
            }
            if (app.getApplicationType() == ApplicationType.EXTERNAL_WEBSITE) {
                skippedExternal++;
                continue;
            }
            if (app.getApplicationStatus() != ApplicationStatus.APPROVED) {
                continue;
            }

            processed++;
            boolean hasApproval = approvalRepository
                    .findByApplicationIdAndApplicationVersionAndApprovalStatus(
                            app.getId(),
                            app.getApplicationVersion(),
                            ApprovalStatus.APPROVED
                    )
                    .isPresent();

            if (!hasApproval) {
                app.setApplicationStatus(ApplicationStatus.FAILED);
                applicationRepository.save(app);
                auditLogRepository.save(new ApplicationAuditLog(
                        app,
                        "APPLY_ALL_FAILED",
                        "Missing explicit version-bound approval record for v" + app.getApplicationVersion()
                ));
                failed++;
                outcomes.add(new ApplyAllResultResponse.ItemOutcome(
                        app.getId(),
                        app.getJob().getId(),
                        app.getJob().getTitle(),
                        app.getJob().getCompanyName(),
                        "FAILED",
                        "Missing valid approval record for current version v" + app.getApplicationVersion() + "."
                ));
                continue;
            }

            // Never falsely mark APPLIED when browser submission cannot verify final receipt
            String reason = browserAutomationService.isEnabled()
                    ? "Automated final submission requires manual verification on Naukri. Kept in Approved AI queue."
                    : "Browser automation is disabled. Submit manually and confirm with a reference ID.";
            auditLogRepository.save(new ApplicationAuditLog(
                    app,
                    "APPLY_ALL_NEEDS_ATTENTION",
                    reason
            ));
            needsAttention++;
            outcomes.add(new ApplyAllResultResponse.ItemOutcome(
                    app.getId(),
                    app.getJob().getId(),
                    app.getJob().getTitle(),
                    app.getJob().getCompanyName(),
                    "NEEDS_ATTENTION",
                    reason
            ));
        }

        return new ApplyAllResultResponse(
                processed,
                applied,
                failed,
                needsAttention,
                skippedExternal,
                skippedAlreadyApplied,
                outcomes
        );
    }

    /**
     * Atomically transitions a verified submission to APPLIED, records timestamp & method,
     * and creates the initial immutable status history record.
     */
    JobApplication markAsApplied(
            JobApplication application,
            ApplicationMethod method,
            String submissionReference,
            String updatedBy,
            String notes) {
        application.setApplicationStatus(ApplicationStatus.APPLIED);
        application.setTrackingStatus(ApplicationTrackingStatus.APPLIED);
        application.setApplicationMethod(method);
        application.setAppliedAt(Instant.now());
        application.setSubmissionReference(submissionReference);
        if (notes != null && !notes.isBlank()
                && (application.getTrackingNotes() == null || application.getTrackingNotes().isBlank())) {
            application.setTrackingNotes(notes.trim());
        }
        JobApplication saved = applicationRepository.save(application);

        statusHistoryRepository.save(new ApplicationStatusHistory(
                saved,
                null,
                ApplicationTrackingStatus.APPLIED.name(),
                updatedBy,
                notes
        ));
        auditLogRepository.save(new ApplicationAuditLog(
                saved,
                "APPLIED",
                notes + " (Method: " + method + ", Reference: " + submissionReference + ")"
        ));
        log.info("Marked application id={} version={} as APPLIED (method={}, ref={})",
                saved.getId(), saved.getApplicationVersion(), method, submissionReference);
        return saved;
    }
}
