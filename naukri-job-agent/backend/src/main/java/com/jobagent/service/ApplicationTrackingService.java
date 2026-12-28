package com.jobagent.service;

import com.jobagent.dto.ApplicationResponse;
import com.jobagent.dto.DashboardSummaryResponse;
import com.jobagent.dto.StatusHistoryResponse;
import com.jobagent.dto.TrackingStatusUpdateRequest;
import com.jobagent.entity.ApplicationAuditLog;
import com.jobagent.entity.ApplicationStatusHistory;
import com.jobagent.entity.JobApplication;
import com.jobagent.entity.User;
import com.jobagent.entity.UserPreference;
import com.jobagent.entity.enums.ApplicationStatus;
import com.jobagent.entity.enums.ApplicationTrackingStatus;
import com.jobagent.entity.enums.ApplicationType;
import com.jobagent.exception.ApprovalViolationException;
import com.jobagent.exception.ResourceNotFoundException;
import com.jobagent.repository.ApplicationAuditLogRepository;
import com.jobagent.repository.ApplicationRepository;
import com.jobagent.repository.ApplicationStatusHistoryRepository;
import com.jobagent.repository.JobAnalysisRepository;
import com.jobagent.repository.JobRepository;
import com.jobagent.repository.ResumeRepository;
import com.jobagent.repository.UserPreferenceRepository;
import com.jobagent.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

@Service
public class ApplicationTrackingService {

    private static final String DEFAULT_USER_EMAIL = "candidate@local.jobagent";
    private static final int DEFAULT_MIN_MATCH_SCORE = 70;
    private static final List<ApplicationStatus> ACTIVE_QUEUE_STATUSES = List.of(
            ApplicationStatus.PENDING_APPROVAL,
            ApplicationStatus.APPROVED,
            ApplicationStatus.FAILED
    );
    private static final List<ApplicationTrackingStatus> INTERVIEW_ACTIVE_STATUSES = List.of(
            ApplicationTrackingStatus.INTERVIEW_SCHEDULED,
            ApplicationTrackingStatus.INTERVIEW_IN_PROGRESS
    );

    private final JobRepository jobRepository;
    private final JobAnalysisRepository jobAnalysisRepository;
    private final ApplicationRepository applicationRepository;
    private final ApplicationStatusHistoryRepository statusHistoryRepository;
    private final ApplicationAuditLogRepository auditLogRepository;
    private final ResumeRepository resumeRepository;
    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final ApplicationPreparationService preparationService;

    public ApplicationTrackingService(
            JobRepository jobRepository,
            JobAnalysisRepository jobAnalysisRepository,
            ApplicationRepository applicationRepository,
            ApplicationStatusHistoryRepository statusHistoryRepository,
            ApplicationAuditLogRepository auditLogRepository,
            ResumeRepository resumeRepository,
            UserRepository userRepository,
            UserPreferenceRepository preferenceRepository,
            ApplicationPreparationService preparationService) {
        this.jobRepository = jobRepository;
        this.jobAnalysisRepository = jobAnalysisRepository;
        this.applicationRepository = applicationRepository;
        this.statusHistoryRepository = statusHistoryRepository;
        this.auditLogRepository = auditLogRepository;
        this.resumeRepository = resumeRepository;
        this.userRepository = userRepository;
        this.preferenceRepository = preferenceRepository;
        this.preparationService = preparationService;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getDashboardSummary() {
        int minScore = resolveMinimumMatchScore();
        long totalJobs = jobRepository.count();
        long matchingJobs = jobAnalysisRepository.countByMatchScoreGreaterThanEqual(minScore);
        long pendingApprovals = applicationRepository.countByApplicationStatus(ApplicationStatus.PENDING_APPROVAL);
        long approved = applicationRepository.countByApplicationStatus(ApplicationStatus.APPROVED);
        long applied = applicationRepository.countByApplicationStatus(ApplicationStatus.APPLIED);
        long rejected = applicationRepository.countByApplicationStatus(ApplicationStatus.REJECTED);
        long failed = applicationRepository.countByApplicationStatus(ApplicationStatus.FAILED);
        long totalResumes = resumeRepository.count();
        long shortlisted = Math.max(matchingJobs, pendingApprovals + approved + applied);

        long pendingAiApplications = applicationRepository
                .countByApplicationStatusInAndApplicationTypeNot(ACTIVE_QUEUE_STATUSES, ApplicationType.EXTERNAL_WEBSITE);
        long manualApplicationsPending = applicationRepository
                .countByApplicationStatusInAndApplicationType(ACTIVE_QUEUE_STATUSES, ApplicationType.EXTERNAL_WEBSITE);
        long trackingShortlisted = applicationRepository
                .countByApplicationStatusAndTrackingStatus(ApplicationStatus.APPLIED, ApplicationTrackingStatus.SHORTLISTED);
        long interviewsScheduled = applicationRepository
                .countByApplicationStatusAndTrackingStatusIn(ApplicationStatus.APPLIED, INTERVIEW_ACTIVE_STATUSES);
        long offersReceived = applicationRepository
                .countByApplicationStatusAndTrackingStatus(ApplicationStatus.APPLIED, ApplicationTrackingStatus.OFFER_RECEIVED);
        long trackingRejected = applicationRepository
                .countByApplicationStatusAndTrackingStatus(ApplicationStatus.APPLIED, ApplicationTrackingStatus.REJECTED);

        return new DashboardSummaryResponse(
                totalJobs,
                matchingJobs,
                shortlisted,
                pendingApprovals,
                applied,
                rejected,
                totalResumes,
                minScore,
                pendingAiApplications,
                manualApplicationsPending,
                applied,
                trackingShortlisted,
                interviewsScheduled,
                offersReceived,
                trackingRejected,
                failed
        );
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> listAppliedApplications(
            String search,
            ApplicationType applicationType,
            ApplicationTrackingStatus trackingStatus,
            LocalDate fromDate,
            LocalDate toDate) {
        String query = search == null ? "" : search.trim().toLowerCase();
        ZoneId zoneId = ZoneId.systemDefault();

        return applicationRepository
                .findByApplicationStatusOrderByAppliedAtDescUpdatedAtDesc(ApplicationStatus.APPLIED)
                .stream()
                .filter(app -> {
                    if (!query.isEmpty()) {
                        String title = app.getJob().getTitle() == null ? "" : app.getJob().getTitle().toLowerCase();
                        String company = app.getJob().getCompanyName() == null ? "" : app.getJob().getCompanyName().toLowerCase();
                        if (!title.contains(query) && !company.contains(query)) {
                            return false;
                        }
                    }
                    if (applicationType != null && app.getApplicationType() != applicationType) {
                        return false;
                    }
                    ApplicationTrackingStatus effectiveStatus = app.getTrackingStatus() != null
                            ? app.getTrackingStatus()
                            : ApplicationTrackingStatus.APPLIED;
                    if (trackingStatus != null && effectiveStatus != trackingStatus) {
                        return false;
                    }
                    if (fromDate != null || toDate != null) {
                        Instant timestamp = app.getAppliedAt() != null ? app.getAppliedAt() : app.getUpdatedAt();
                        if (timestamp == null) {
                            return false;
                        }
                        LocalDate appliedLocalDate = timestamp.atZone(zoneId).toLocalDate();
                        if (fromDate != null && appliedLocalDate.isBefore(fromDate)) {
                            return false;
                        }
                        if (toDate != null && appliedLocalDate.isAfter(toDate)) {
                            return false;
                        }
                    }
                    return true;
                })
                .map(preparationService::toResponse)
                .toList();
    }

    /**
     * Updates the post-submission tracking status without modifying applicationStatus
     * or triggering another application. Always appends a new immutable history entry.
     */
    @Transactional
    public ApplicationResponse updateTrackingStatus(Long applicationId, TrackingStatusUpdateRequest request) {
        JobApplication application = applicationRepository.findByIdForUpdate(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + applicationId));

        if (application.getApplicationStatus() != ApplicationStatus.APPLIED) {
            throw new ApprovalViolationException(
                    "Tracking status can only be updated for successfully applied jobs (current status: "
                            + application.getApplicationStatus() + ").");
        }

        String previousStatus = application.getTrackingStatus() != null
                ? application.getTrackingStatus().name()
                : ApplicationTrackingStatus.APPLIED.name();
        String newStatus = request.trackingStatus().name();
        String updatedBy = request.updatedBy() != null && !request.updatedBy().isBlank()
                ? request.updatedBy().trim()
                : "User";
        String notes = request.notes() != null && !request.notes().isBlank()
                ? request.notes().trim()
                : null;

        application.setTrackingStatus(request.trackingStatus());
        if (notes != null) {
            application.setTrackingNotes(notes);
        }
        JobApplication saved = applicationRepository.save(application);

        statusHistoryRepository.save(new ApplicationStatusHistory(
                saved,
                previousStatus,
                newStatus,
                updatedBy,
                notes
        ));

        auditLogRepository.save(new ApplicationAuditLog(
                saved,
                "TRACKING_STATUS_UPDATED",
                "Tracking status updated from " + previousStatus + " to " + newStatus
                        + " by " + updatedBy + (notes != null ? ". Notes: " + notes : ".")
        ));

        return preparationService.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<StatusHistoryResponse> getStatusHistory(Long applicationId) {
        if (!applicationRepository.existsById(applicationId)) {
            throw new ResourceNotFoundException("Application not found with id: " + applicationId);
        }
        return statusHistoryRepository.findByApplicationIdOrderByUpdatedAtAscIdAsc(applicationId).stream()
                .map(entry -> new StatusHistoryResponse(
                        entry.getId(),
                        entry.getApplication().getId(),
                        entry.getPreviousStatus(),
                        entry.getNewStatus(),
                        entry.getUpdatedBy(),
                        entry.getUpdatedAt(),
                        entry.getNotes()
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public String exportApplicationsAsCsv() {
        List<ApplicationResponse> applications = preparationService.listAllApplications();
        StringBuilder csv = new StringBuilder();
        csv.append("ID,Company,Job Title,Location,Match Score,Application Type,Application Method,Application Status,Approval Status,Tracking Status,Version,Resume,Applied At,Submission Reference,Tracking Notes,Job URL\n");

        for (ApplicationResponse app : applications) {
            csv.append(escapeCsv(app.id())).append(',')
                    .append(escapeCsv(app.companyName())).append(',')
                    .append(escapeCsv(app.jobTitle())).append(',')
                    .append(escapeCsv(app.location())).append(',')
                    .append(escapeCsv(app.matchScore())).append(',')
                    .append(escapeCsv(app.applicationType())).append(',')
                    .append(escapeCsv(app.applicationMethod())).append(',')
                    .append(escapeCsv(app.applicationStatus())).append(',')
                    .append(escapeCsv(app.approvalStatus())).append(',')
                    .append(escapeCsv(app.trackingStatus())).append(',')
                    .append(escapeCsv(app.applicationVersion())).append(',')
                    .append(escapeCsv(app.resumeFileName())).append(',')
                    .append(escapeCsv(app.appliedAt())).append(',')
                    .append(escapeCsv(app.submissionReference())).append(',')
                    .append(escapeCsv(app.trackingNotes())).append(',')
                    .append(escapeCsv(app.jobUrl()))
                    .append('\n');
        }
        return csv.toString();
    }

    private int resolveMinimumMatchScore() {
        User user = userRepository.findByEmail(DEFAULT_USER_EMAIL).orElse(null);
        if (user == null) {
            return DEFAULT_MIN_MATCH_SCORE;
        }
        return preferenceRepository.findByUserId(user.getId())
                .map(UserPreference::getMinimumMatchScore)
                .orElse(DEFAULT_MIN_MATCH_SCORE);
    }

    private String escapeCsv(Object value) {
        if (value == null) {
            return "";
        }
        String text = String.valueOf(value);
        // Mitigate CSV formula injection for spreadsheet apps
        if (!text.isEmpty() && (text.startsWith("=") || text.startsWith("+")
                || text.startsWith("-") || text.startsWith("@"))) {
            text = "'" + text;
        }
        boolean needsQuotes = text.contains(",") || text.contains("\"")
                || text.contains("\n") || text.contains("\r");
        if (needsQuotes) {
            return "\"" + text.replace("\"", "\"\"") + "\"";
        }
        return text;
    }
}
