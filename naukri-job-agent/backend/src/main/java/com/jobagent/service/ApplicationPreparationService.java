package com.jobagent.service;

import com.jobagent.browser.BrowserAutomationService;
import com.jobagent.dto.ApplicationResponse;
import com.jobagent.dto.ApplicationTypeUpdateRequest;
import com.jobagent.dto.BatchOperationResponse;
import com.jobagent.dto.BatchPrepareRequest;
import com.jobagent.dto.MissingFieldDetail;
import com.jobagent.dto.PrepareApplicationRequest;
import com.jobagent.dto.ResumeParsedData;
import com.jobagent.entity.ApplicationAuditLog;
import com.jobagent.entity.Job;
import com.jobagent.entity.JobAnalysis;
import com.jobagent.entity.JobApplication;
import com.jobagent.entity.Resume;
import com.jobagent.entity.User;
import com.jobagent.entity.UserPreference;
import com.jobagent.entity.enums.ApplicationStatus;
import com.jobagent.entity.enums.ApplicationType;
import com.jobagent.entity.enums.ApprovalStatus;
import com.jobagent.exception.ApprovalViolationException;
import com.jobagent.exception.ResourceNotFoundException;
import com.jobagent.repository.ApplicationAuditLogRepository;
import com.jobagent.repository.ApplicationRepository;
import com.jobagent.repository.JobAnalysisRepository;
import com.jobagent.repository.JobRepository;
import com.jobagent.repository.ResumeRepository;
import com.jobagent.repository.UserPreferenceRepository;
import com.jobagent.repository.UserRepository;
import com.jobagent.resume.ResumeTextSectionParser;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Prepares job application previews using ONLY verified profile and resume facts.
 * Never submits applications at this stage — every prepared application enters PENDING_APPROVAL.
 */
@Service
public class ApplicationPreparationService {

    private static final Logger log = LoggerFactory.getLogger(ApplicationPreparationService.class);
    private static final String DEFAULT_USER_EMAIL = "candidate@local.jobagent";
    private static final List<String> STANDARD_SCREENING_FIELDS = List.of(
            "Notice Period",
            "Current CTC",
            "Expected CTC"
    );
    private static final List<String> NON_REUSABLE_FIELDS = List.of(
            "Job URL",
            "Resume File",
            "Preferred Location",
            "Experience Range (yrs)"
    );

    private final ApplicationRepository applicationRepository;
    private final ApplicationAuditLogRepository auditLogRepository;
    private final JobRepository jobRepository;
    private final ResumeRepository resumeRepository;
    private final JobAnalysisRepository jobAnalysisRepository;
    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final ResumeTextSectionParser sectionParser;
    private final BrowserAutomationService browserAutomationService;

    public ApplicationPreparationService(
            ApplicationRepository applicationRepository,
            ApplicationAuditLogRepository auditLogRepository,
            JobRepository jobRepository,
            ResumeRepository resumeRepository,
            JobAnalysisRepository jobAnalysisRepository,
            UserRepository userRepository,
            UserPreferenceRepository preferenceRepository,
            ResumeTextSectionParser sectionParser,
            BrowserAutomationService browserAutomationService) {
        this.applicationRepository = applicationRepository;
        this.auditLogRepository = auditLogRepository;
        this.jobRepository = jobRepository;
        this.resumeRepository = resumeRepository;
        this.jobAnalysisRepository = jobAnalysisRepository;
        this.userRepository = userRepository;
        this.preferenceRepository = preferenceRepository;
        this.sectionParser = sectionParser;
        this.browserAutomationService = browserAutomationService;
    }

    @Transactional
    public ApplicationResponse prepareApplication(PrepareApplicationRequest request) {
        Job job = jobRepository.findById(request.jobId())
                .orElseThrow(() -> new ResourceNotFoundException("Job not found with id: " + request.jobId()));
        User user = getDefaultUser();
        UserPreference preferences = preferenceRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "User preferences not found. Verify Flyway migration V3 has been applied."));
        Resume resume = resolveResume(user.getId(), request.resumeId());

        JobApplication existing = applicationRepository.findByJobId(job.getId()).orElse(null);
        if (existing != null && existing.getApplicationStatus() == ApplicationStatus.APPLIED) {
            throw new IllegalStateException(
                    "An application has already been submitted for job id=" + job.getId() + ".");
        }

        ResumeParsedData parsedResume = sectionParser.parse(resume.getExtractedText());
        Map<String, String> filledFields = new LinkedHashMap<>();
        List<String> missingFields = new ArrayList<>();

        Map<String, String> requestAnswers = request.additionalAnswers() == null ? Map.of() : request.additionalAnswers();
        Map<String, String> savedDefaults = preferences.getSavedProfileAnswers() == null
                ? new LinkedHashMap<>()
                : new LinkedHashMap<>(preferences.getSavedProfileAnswers());

        // Persist newly provided reusable answers to MySQL so future job openings auto-fill them
        boolean defaultsUpdated = mergeReusableAnswers(savedDefaults, requestAnswers);
        if (defaultsUpdated) {
            preferences.setSavedProfileAnswers(savedDefaults);
            preferenceRepository.save(preferences);
            log.info("Saved {} reusable profile/screening answer(s) for future job applications.",
                    savedDefaults.size());
        }

        // Fill priority: explicit request answer > verified resume/user/job > saved reusable profile answer
        putOrMarkMissing(filledFields, missingFields, "Full Name",
                firstNonBlank(findAnswerCaseInsensitive(requestAnswers, "Full Name"),
                        firstNonBlank(parsedResume.name(),
                                firstNonBlank(user.getName(), findAnswerCaseInsensitive(savedDefaults, "Full Name")))));
        putOrMarkMissing(filledFields, missingFields, "Email",
                firstNonBlank(findAnswerCaseInsensitive(requestAnswers, "Email"),
                        firstNonBlank(parsedResume.email(),
                                firstNonBlank(user.getEmail(), findAnswerCaseInsensitive(savedDefaults, "Email")))));
        putOrMarkMissing(filledFields, missingFields, "Phone",
                firstNonBlank(findAnswerCaseInsensitive(requestAnswers, "Phone"),
                        firstNonBlank(parsedResume.phone(), findAnswerCaseInsensitive(savedDefaults, "Phone"))));
        putOrMarkMissing(filledFields, missingFields, "Preferred Location",
                firstNonBlank(findAnswerCaseInsensitive(requestAnswers, "Preferred Location"),
                        firstNonBlank(
                                job.getLocation() != null && !job.getLocation().isBlank() ? job.getLocation() : null,
                                firstNonBlank(findAnswerCaseInsensitive(savedDefaults, "Preferred Location"),
                                        preferences.getPreferredLocations().isEmpty() ? null : preferences.getPreferredLocations().getFirst()))));
        putOrMarkMissing(filledFields, missingFields, "Resume File", resume.getOriginalFileName());
        putOrMarkMissing(filledFields, missingFields, "Experience Range (yrs)",
                firstNonBlank(findAnswerCaseInsensitive(requestAnswers, "Experience Range (yrs)"),
                        preferences.getMinimumExperience() + "-" + preferences.getMaximumExperience()));
        putOrMarkMissing(filledFields, missingFields, "Job URL",
                firstNonBlank(findAnswerCaseInsensitive(requestAnswers, "Job URL"), job.getJobUrl()));

        // Check standard screening fields plus any job-specific screening questions
        List<String> questions = new ArrayList<>(STANDARD_SCREENING_FIELDS);
        if (request.screeningQuestions() != null) {
            for (String q : request.screeningQuestions()) {
                if (q != null && !q.isBlank() && !questions.contains(q.trim())) {
                    questions.add(q.trim());
                }
            }
        }
        for (String question : questions) {
            String provided = firstNonBlank(
                    findAnswerCaseInsensitive(requestAnswers, question),
                    findAnswerCaseInsensitive(savedDefaults, question)
            );
            putOrMarkMissing(filledFields, missingFields, question, provided);
        }

        boolean isRePrepare = existing != null;
        JobApplication application = existing != null ? existing : new JobApplication();
        application.setJob(job);
        application.setResume(resume);
        application.setApplicationStatus(ApplicationStatus.PENDING_APPROVAL);
        application.setApprovalStatus(ApprovalStatus.PENDING);
        application.setApplicationVersion(isRePrepare ? existing.getApplicationVersion() + 1 : 1);
        application.setApplicationType(resolveApplicationType(job, request, existing));
        if (request.companyCareerUrl() != null && !request.companyCareerUrl().isBlank()) {
            application.setCompanyCareerUrl(request.companyCareerUrl().trim());
        } else if (application.getApplicationType() == ApplicationType.EXTERNAL_WEBSITE
                && (application.getCompanyCareerUrl() == null || application.getCompanyCareerUrl().isBlank())
                && isExternalJobUrl(job.getJobUrl())) {
            application.setCompanyCareerUrl(job.getJobUrl().trim());
        }
        application.setPreparedFields(filledFields);
        application.setMissingFields(missingFields);

        JobApplication saved = applicationRepository.save(application);

        String action = isRePrepare ? "RE_PREPARED" : "PREPARED";
        String details = action + " application v" + saved.getApplicationVersion()
                + " for '" + job.getTitle() + "' at '" + job.getCompanyName()
                + "' using resume '" + resume.getOriginalFileName()
                + "'. Missing fields: " + (missingFields.isEmpty() ? "none" : String.join(", ", missingFields))
                + ". Status set to PENDING_APPROVAL (NOT submitted).";
        auditLogRepository.save(new ApplicationAuditLog(saved, action, details));

        log.info("Prepared application id={} version={} jobId={} missingCount={} (NOT submitted)",
                saved.getId(), saved.getApplicationVersion(), job.getId(), missingFields.size());

        return toResponse(saved);
    }

    @Transactional
    public BatchOperationResponse prepareBatch(BatchPrepareRequest request) {
        List<ApplicationResponse> prepared = new ArrayList<>();
        List<String> messages = new ArrayList<>();
        int skipped = 0;

        for (Long jobId : request.jobIds().stream().distinct().toList()) {
            try {
                ApplicationResponse response = prepareApplication(new PrepareApplicationRequest(
                        jobId,
                        request.resumeId(),
                        null,
                        request.additionalAnswers()
                ));
                prepared.add(response);
            } catch (IllegalStateException ex) {
                skipped++;
                messages.add("Job " + jobId + " skipped: " + ex.getMessage());
            }
        }

        return new BatchOperationResponse(
                request.jobIds().size(),
                prepared.size(),
                skipped,
                messages,
                prepared
        );
    }

    @Transactional
    public BatchOperationResponse fillMissingForAllPending(Map<String, String> answers) {
        List<JobApplication> pending = applicationRepository
                .findByApplicationStatusOrderByUpdatedAtDesc(ApplicationStatus.PENDING_APPROVAL);
        List<ApplicationResponse> updated = new ArrayList<>();
        List<String> messages = new ArrayList<>();
        int skipped = 0;

        for (JobApplication app : pending) {
            if (app.getMissingFields() == null || app.getMissingFields().isEmpty()) {
                skipped++;
                continue;
            }
            List<String> customQuestions = app.getMissingFields().stream()
                    .filter(f -> !STANDARD_SCREENING_FIELDS.contains(f)
                            && !f.equals("Full Name")
                            && !f.equals("Email")
                            && !f.equals("Phone")
                            && !f.equals("Preferred Location")
                            && !f.equals("Resume File")
                            && !f.equals("Experience Range (yrs)")
                            && !f.equals("Job URL"))
                    .toList();
            updated.add(prepareApplication(new PrepareApplicationRequest(
                    app.getJob().getId(),
                    app.getResume().getId(),
                    customQuestions,
                    answers
            )));
        }
        messages.add("Updated " + updated.size() + " pending application(s) with saved answers.");
        return new BatchOperationResponse(pending.size(), updated.size(), skipped, messages, updated);
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> listAllApplications() {
        return applicationRepository.findAllByOrderByUpdatedAtDesc().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> listPendingApprovals() {
        return applicationRepository.findByApplicationStatusOrderByUpdatedAtDesc(ApplicationStatus.PENDING_APPROVAL)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> listAiQueueApplications() {
        return applicationRepository
                .findByApplicationStatusNotAndApplicationTypeNotOrderByUpdatedAtDesc(
                        ApplicationStatus.APPLIED,
                        ApplicationType.EXTERNAL_WEBSITE
                )
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> listManualQueueApplications() {
        return applicationRepository
                .findByApplicationStatusNotAndApplicationTypeOrderByUpdatedAtDesc(
                        ApplicationStatus.APPLIED,
                        ApplicationType.EXTERNAL_WEBSITE
                )
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public ApplicationResponse updateApplicationType(Long id, ApplicationTypeUpdateRequest request) {
        JobApplication application = applicationRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + id));
        if (application.getApplicationStatus() == ApplicationStatus.APPLIED) {
            throw new ApprovalViolationException(
                    "Cannot change application type after the application has already been submitted.");
        }
        ApplicationType previousType = application.getApplicationType();
        application.setApplicationType(request.applicationType());
        if (request.companyCareerUrl() != null) {
            String trimmed = request.companyCareerUrl().trim();
            application.setCompanyCareerUrl(trimmed.isEmpty() ? null : trimmed);
        }
        JobApplication saved = applicationRepository.save(application);
        auditLogRepository.save(new ApplicationAuditLog(
                saved,
                "APPLICATION_TYPE_UPDATED",
                "Changed application type from " + previousType + " to " + saved.getApplicationType() + "."
        ));
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public ApplicationResponse getApplicationById(Long id) {
        JobApplication application = applicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + id));
        return toResponse(application);
    }

    public ApplicationResponse toResponse(JobApplication app) {
        Job job = app.getJob();
        Resume resume = app.getResume();
        Integer matchScore = jobAnalysisRepository.findByJobIdAndResumeId(job.getId(), resume.getId())
                .map(JobAnalysis::getMatchScore)
                .or(() -> jobAnalysisRepository.findFirstByJobIdOrderByCreatedAtDesc(job.getId())
                        .map(JobAnalysis::getMatchScore))
                .orElse(null);

        String mode = browserAutomationService.isEnabled()
                ? "PLAYWRIGHT_PREVIEW_READY"
                : "MANUAL_APPLICATION_WORKFLOW";

        List<MissingFieldDetail> missingDetails = (app.getMissingFields() == null ? List.<String>of() : app.getMissingFields())
                .stream()
                .map(this::classifyMissingField)
                .toList();

        return new ApplicationResponse(
                app.getId(),
                job.getId(),
                job.getTitle(),
                job.getCompanyName(),
                job.getLocation(),
                job.getExperienceMin(),
                job.getExperienceMax(),
                job.getSalaryMin(),
                job.getSalaryMax(),
                job.getJobDescription(),
                job.getJobUrl(),
                app.getCompanyCareerUrl(),
                resume.getId(),
                resume.getOriginalFileName(),
                resume.getIsOriginal(),
                matchScore,
                app.getApplicationStatus(),
                app.getApprovalStatus(),
                app.getApplicationType(),
                app.getApplicationMethod(),
                app.getTrackingStatus(),
                app.getTrackingNotes(),
                app.getApplicationVersion(),
                app.getPreparedFields(),
                app.getMissingFields(),
                missingDetails,
                app.getAppliedAt(),
                app.getSubmissionReference(),
                mode,
                app.getCreatedAt(),
                app.getUpdatedAt()
        );
    }

    private ApplicationType resolveApplicationType(Job job, PrepareApplicationRequest request, JobApplication existing) {
        if (request.applicationType() != null) {
            return request.applicationType();
        }
        if (existing != null && existing.getApplicationType() != null) {
            return existing.getApplicationType();
        }
        if (job.getSource() == com.jobagent.entity.enums.JobSource.LINKEDIN) {
            return ApplicationType.EXTERNAL_WEBSITE;
        }
        if (isExternalJobUrl(job.getJobUrl())) {
            return ApplicationType.EXTERNAL_WEBSITE;
        }
        if (request.screeningQuestions() != null && request.screeningQuestions().stream()
                .anyMatch(q -> q != null && !q.isBlank()
                        && STANDARD_SCREENING_FIELDS.stream().noneMatch(s -> s.equalsIgnoreCase(q.trim())))) {
            return ApplicationType.RECRUITER_QUESTIONS;
        }
        return ApplicationType.DIRECT_APPLY;
    }

    private boolean isExternalJobUrl(String url) {
        if (url == null || url.isBlank()) {
            return false;
        }
        String lower = url.trim().toLowerCase();
        return (lower.startsWith("http://") || lower.startsWith("https://"))
                && !lower.contains("naukri.com");
    }

    private MissingFieldDetail classifyMissingField(String fieldName) {
        if (fieldName == null) {
            return new MissingFieldDetail("Unknown", "RECRUITER_QUESTION", "Answer required before applying.");
        }
        return switch (fieldName.trim().toLowerCase()) {
            case "full name", "email", "phone", "resume file" -> new MissingFieldDetail(
                    fieldName,
                    "RESUME",
                    "Missing in your uploaded resume (or add it here for this application)."
            );
            case "notice period", "current ctc", "expected ctc", "preferred location", "experience range (yrs)" ->
                    new MissingFieldDetail(
                            fieldName,
                            "NAUKRI_PROFILE",
                            "Missing from your candidate / Naukri profile (not stored in resume)."
                    );
            case "job url" -> new MissingFieldDetail(
                    fieldName,
                    "JOB_LISTING",
                    "Missing from the imported job listing."
            );
            default -> new MissingFieldDetail(
                    fieldName,
                    "RECRUITER_QUESTION",
                    "Recruiter screening question — provide your answer below."
            );
        };
    }

    private void putOrMarkMissing(
            Map<String, String> filled,
            List<String> missing,
            String fieldName,
            String value) {
        if (value != null && !value.isBlank()) {
            filled.put(fieldName, value.trim());
        } else {
            missing.add(fieldName);
        }
    }

    private boolean mergeReusableAnswers(Map<String, String> savedDefaults, Map<String, String> incoming) {
        boolean changed = false;
        for (Map.Entry<String, String> entry : incoming.entrySet()) {
            String key = entry.getKey() == null ? "" : entry.getKey().trim();
            String value = entry.getValue() == null ? "" : entry.getValue().trim();
            if (key.isEmpty() || value.isEmpty()) {
                continue;
            }
            boolean isNonReusable = NON_REUSABLE_FIELDS.stream().anyMatch(f -> f.equalsIgnoreCase(key));
            if (isNonReusable) {
                continue;
            }
            String existingKey = null;
            for (String k : savedDefaults.keySet()) {
                if (k.equalsIgnoreCase(key)) {
                    existingKey = k;
                    break;
                }
            }
            String targetKey = existingKey != null ? existingKey : key;
            if (!value.equals(savedDefaults.get(targetKey))) {
                savedDefaults.put(targetKey, value);
                changed = true;
            }
        }
        return changed;
    }

    private String findAnswerCaseInsensitive(Map<String, String> answers, String key) {
        for (Map.Entry<String, String> entry : answers.entrySet()) {
            if (entry.getKey() != null && entry.getKey().trim().equalsIgnoreCase(key)) {
                return entry.getValue();
            }
        }
        return null;
    }

    private String firstNonBlank(String primary, String fallback) {
        if (primary != null && !primary.isBlank()) {
            return primary.trim();
        }
        return fallback != null && !fallback.isBlank() ? fallback.trim() : null;
    }

    private User getDefaultUser() {
        return userRepository.findByEmail(DEFAULT_USER_EMAIL)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Default user not found. Verify Flyway migration V3 has been applied."));
    }

    private Resume resolveResume(Long userId, Long requestedResumeId) {
        if (requestedResumeId != null) {
            return resumeRepository.findById(requestedResumeId)
                    .orElseThrow(() -> new ResourceNotFoundException("Resume not found with id: " + requestedResumeId));
        }
        return resumeRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No resume found. Upload a resume before preparing an application."));
    }
}
