package com.jobagent.service;

import com.jobagent.browser.BrowserAutomationService;
import com.jobagent.browser.BrowserAutomationService.BrowserSearchResult;
import com.jobagent.dto.BatchDeleteResponse;
import com.jobagent.dto.JobImportRequest;
import com.jobagent.dto.JobResponse;
import com.jobagent.dto.JobSearchRequest;
import com.jobagent.dto.JobSearchResponse;
import com.jobagent.entity.Job;
import com.jobagent.entity.JobApplication;
import com.jobagent.entity.User;
import com.jobagent.entity.UserPreference;
import com.jobagent.entity.enums.ApplicationStatus;
import com.jobagent.entity.enums.JobSource;
import com.jobagent.exception.ApprovalViolationException;
import com.jobagent.exception.DuplicateResourceException;
import com.jobagent.exception.ResourceNotFoundException;
import com.jobagent.repository.ApplicationRepository;
import com.jobagent.repository.JobRepository;
import com.jobagent.repository.UserPreferenceRepository;
import com.jobagent.repository.UserRepository;
import com.jobagent.util.KeywordMatcher;
import com.jobagent.util.LinkedInPostExtractionUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class JobSearchService {

    private static final Logger log = LoggerFactory.getLogger(JobSearchService.class);
    private static final String DEFAULT_USER_EMAIL = "candidate@local.jobagent";
    private static final Pattern NAUKRI_JOB_ID_PATTERN = Pattern.compile("(\\d{8,14})(?:\\?|$|/)");

    private final JobRepository jobRepository;
    private final ApplicationRepository applicationRepository;
    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final BrowserAutomationService browserAutomationService;

    public JobSearchService(
            JobRepository jobRepository,
            ApplicationRepository applicationRepository,
            UserRepository userRepository,
            UserPreferenceRepository preferenceRepository,
            BrowserAutomationService browserAutomationService) {
        this.jobRepository = jobRepository;
        this.applicationRepository = applicationRepository;
        this.userRepository = userRepository;
        this.preferenceRepository = preferenceRepository;
        this.browserAutomationService = browserAutomationService;
    }

    @Transactional
    public JobResponse importJob(JobImportRequest request) {
        validateRanges(request);
        String validatedUrl = normalizeAndValidateUrl(request.jobUrl());
        JobSource source = resolveSource(request.source(), validatedUrl);
        String externalJobId = resolveExternalJobId(request.externalJobId(), validatedUrl);

        if (isDuplicate(source, externalJobId, validatedUrl, request.title(), request.companyName(), request.location())) {
            throw new DuplicateResourceException(
                    "Job already exists: '" + request.title() + "' at '" + request.companyName() + "'."
            );
        }

        Job job = mapToEntity(request, source, externalJobId, validatedUrl);
        Job saved = jobRepository.save(job);
        log.info("Imported job id={} source={} title='{}' company='{}'",
                saved.getId(), saved.getSource(), saved.getTitle(), saved.getCompanyName());
        return toResponse(saved, loadConfiguredSkills());
    }

    @Transactional
    public JobSearchResponse searchJobs(JobSearchRequest request) {
        JobSearchRequest enriched = enrichWithSavedPreferences(request);
        BrowserSearchResult result = browserAutomationService.searchJobs(enriched);
        List<String> configuredSkills = loadConfiguredSkills();

        List<JobResponse> savedJobs = new ArrayList<>();
        int duplicates = 0;
        int filteredOut = 0;

        for (JobImportRequest candidate : result.jobs()) {
            List<String> matchedSkills = extractSkillsFromDescription(candidate.jobDescription(), configuredSkills);
            if (!KeywordMatcher.matchesKeywordInDescriptionOrSkills(
                    candidate.jobDescription(), matchedSkills, KeywordMatcher.DEFAULT_REQUIRED_KEYWORD)) {
                filteredOut++;
                log.debug("Skipping discovered job '{}' at '{}' — missing keyword '{}' in description or skills.",
                        candidate.title(), candidate.companyName(), KeywordMatcher.DEFAULT_REQUIRED_KEYWORD);
                continue;
            }

            String validatedUrl = normalizeAndValidateUrl(candidate.jobUrl());
            JobSource source = resolveSource(candidate.source(), validatedUrl);
            String externalJobId = resolveExternalJobId(candidate.externalJobId(), validatedUrl);

            if (isDuplicate(source, externalJobId, validatedUrl,
                    candidate.title(), candidate.companyName(), candidate.location())) {
                duplicates++;
                continue;
            }

            Job saved = jobRepository.save(mapToEntity(candidate, source, externalJobId, validatedUrl));
            savedJobs.add(toResponse(saved, configuredSkills));
        }

        String mode = browserAutomationService.isEnabled() && !result.manualFallbackRequired()
                ? "PLAYWRIGHT_PERMITTED"
                : "MANUAL_FALLBACK";

        String message = result.message();
        if (filteredOut > 0) {
            message = message + " Filtered out " + filteredOut
                    + " listing(s) missing keyword '" + KeywordMatcher.DEFAULT_REQUIRED_KEYWORD
                    + "' in description or skills.";
        }

        return new JobSearchResponse(
                mode,
                result.manualFallbackRequired(),
                message,
                result.jobs().size(),
                savedJobs.size(),
                duplicates,
                savedJobs
        );
    }

    public BrowserAutomationService.ManualLoginResult openManualLoginSession() {
        return browserAutomationService.openManualLoginSession();
    }

    @Transactional(readOnly = true)
    public List<JobResponse> listJobs(
            String titleFilter,
            String companyFilter,
            String locationFilter,
            Integer experienceYears,
            JobSource sourceFilter) {
        return listJobs(titleFilter, companyFilter, locationFilter, experienceYears, sourceFilter, null);
    }

    @Transactional(readOnly = true)
    public List<JobResponse> listJobs(
            String titleFilter,
            String companyFilter,
            String locationFilter,
            Integer experienceYears,
            JobSource sourceFilter,
            Integer postedWithinDays) {
        List<String> configuredSkills = loadConfiguredSkills();
        return jobRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(job -> matchesText(job.getTitle(), titleFilter))
                .filter(job -> matchesText(job.getCompanyName(), companyFilter))
                .filter(job -> matchesText(job.getLocation(), locationFilter))
                .filter(job -> matchesExperience(job, experienceYears))
                .filter(job -> sourceFilter == null || job.getSource() == sourceFilter)
                .filter(job -> matchesPostedWithinDays(job, postedWithinDays))
                .map(job -> toResponse(job, configuredSkills))
                .toList();
    }

    private boolean matchesPostedWithinDays(Job job, Integer postedWithinDays) {
        if (postedWithinDays == null || postedWithinDays <= 0) {
            return true;
        }
        if (job.getPostedDate() == null) {
            return false;
        }
        LocalDate cutoff = LocalDate.now().minusDays(postedWithinDays);
        return !job.getPostedDate().isBefore(cutoff);
    }

    @Transactional(readOnly = true)
    public JobResponse getJobById(Long id) {
        Job job = findJobOrThrow(id);
        return toResponse(job, loadConfiguredSkills());
    }

    @Transactional
    public void deleteJob(Long id) {
        Job job = findJobOrThrow(id);
        JobApplication application = applicationRepository.findByJobId(id).orElse(null);
        if (application != null) {
            if (application.getApplicationStatus() == ApplicationStatus.APPLIED) {
                throw new ApprovalViolationException(
                        "Cannot delete job '" + job.getTitle() + "' because it has already been applied to. "
                                + "Applied job history must be preserved.");
            }
            applicationRepository.delete(application);
            applicationRepository.flush();
        }
        jobRepository.delete(job);
        log.info("Deleted job id={} title='{}' company='{}'", job.getId(), job.getTitle(), job.getCompanyName());
    }

    @Transactional
    public BatchDeleteResponse deleteJobsBatch(List<Long> jobIds) {
        List<Long> distinctIds = jobIds.stream().distinct().toList();
        List<Long> deletedIds = new ArrayList<>();
        List<String> messages = new ArrayList<>();
        int skipped = 0;

        for (Long jobId : distinctIds) {
            try {
                deleteJob(jobId);
                deletedIds.add(jobId);
            } catch (ResourceNotFoundException | ApprovalViolationException ex) {
                skipped++;
                messages.add("Job " + jobId + " skipped: " + ex.getMessage());
            }
        }

        return new BatchDeleteResponse(
                distinctIds.size(),
                deletedIds.size(),
                skipped,
                deletedIds,
                messages
        );
    }

    public Job findJobOrThrow(Long id) {
        return jobRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Job not found with id: " + id));
    }

    private JobSearchRequest enrichWithSavedPreferences(JobSearchRequest request) {
        if (request.location() != null && !request.location().isBlank() && request.experienceYears() != null) {
            return request;
        }
        UserPreference prefs = findDefaultPreferences();
        if (prefs == null) {
            return request;
        }
        String location = (request.location() != null && !request.location().isBlank())
                ? request.location()
                : (prefs.getPreferredLocations().isEmpty() ? null : prefs.getPreferredLocations().getFirst());
        Integer experience = request.experienceYears() != null
                ? request.experienceYears()
                : prefs.getMinimumExperience();
        return new JobSearchRequest(
                request.title(),
                location,
                experience,
                request.maxResults(),
                request.postedWithinDays()
        );
    }

    private List<String> loadConfiguredSkills() {
        UserPreference prefs = findDefaultPreferences();
        return prefs == null ? List.of() : prefs.getSkills();
    }

    private UserPreference findDefaultPreferences() {
        User user = userRepository.findByEmail(DEFAULT_USER_EMAIL).orElse(null);
        if (user == null) {
            return null;
        }
        return preferenceRepository.findByUserId(user.getId()).orElse(null);
    }

    private boolean isDuplicate(
            JobSource source,
            String externalJobId,
            String jobUrl,
            String title,
            String companyName,
            String location) {
        if (externalJobId != null && !externalJobId.isBlank()
                && jobRepository.existsBySourceAndExternalJobId(source, externalJobId)) {
            return true;
        }
        if (jobUrl != null && !jobUrl.isBlank() && jobRepository.existsByJobUrl(jobUrl)) {
            return true;
        }
        if (location != null && !location.isBlank()
                && jobRepository.existsByTitleIgnoreCaseAndCompanyNameIgnoreCaseAndLocationIgnoreCase(
                title.trim(), companyName.trim(), location.trim())) {
            return true;
        }
        return false;
    }

    private void validateRanges(JobImportRequest request) {
        if (request.experienceMin() != null && request.experienceMax() != null
                && request.experienceMax() < request.experienceMin()) {
            throw new IllegalArgumentException("Maximum experience cannot be less than minimum experience.");
        }
        if (request.salaryMin() != null && request.salaryMax() != null
                && request.salaryMax().compareTo(request.salaryMin()) < 0) {
            throw new IllegalArgumentException("Maximum salary cannot be less than minimum salary.");
        }
    }

    private String normalizeAndValidateUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            return null;
        }
        String trimmed = rawUrl.trim();
        try {
            URI uri = URI.create(trimmed);
            String scheme = uri.getScheme();
            if (scheme == null || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))) {
                throw new IllegalArgumentException("Job URL must start with http:// or https://");
            }
            if (uri.getHost() == null || uri.getHost().isBlank()) {
                throw new IllegalArgumentException("Job URL must include a valid hostname.");
            }
            return trimmed;
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid job URL: " + ex.getMessage(), ex);
        }
    }

    private JobSource resolveSource(JobSource requestedSource, String validatedUrl) {
        if (requestedSource != null) {
            return requestedSource;
        }
        if (validatedUrl != null) {
            if (validatedUrl.toLowerCase(Locale.ROOT).contains("naukri.com")) {
                return JobSource.NAUKRI;
            }
            return JobSource.MANUAL_URL;
        }
        return JobSource.MANUAL_TEXT;
    }

    private String resolveExternalJobId(String explicitId, String validatedUrl) {
        if (explicitId != null && !explicitId.isBlank()) {
            return explicitId.trim();
        }
        if (validatedUrl != null && validatedUrl.toLowerCase(Locale.ROOT).contains("naukri.com")) {
            Matcher matcher = NAUKRI_JOB_ID_PATTERN.matcher(validatedUrl);
            if (matcher.find()) {
                return matcher.group(1);
            }
        }
        return null;
    }

    private Job mapToEntity(JobImportRequest request, JobSource source, String externalJobId, String validatedUrl) {
        Job job = new Job();
        job.setExternalJobId(externalJobId);
        job.setTitle(request.title().trim());
        job.setCompanyName(request.companyName().trim());
        job.setLocation(request.location() == null ? null : request.location().trim());
        job.setExperienceMin(request.experienceMin());
        job.setExperienceMax(request.experienceMax());
        job.setSalaryMin(request.salaryMin());
        job.setSalaryMax(request.salaryMax());
        job.setJobDescription(request.jobDescription().trim());
        job.setJobUrl(validatedUrl);
        job.setPostedDate(request.postedDate());
        job.setSource(source);
        return job;
    }

    private boolean matchesText(String value, String filter) {
        if (filter == null || filter.isBlank()) {
            return true;
        }
        return value != null && value.toLowerCase(Locale.ROOT).contains(filter.trim().toLowerCase(Locale.ROOT));
    }

    private boolean matchesExperience(Job job, Integer targetExperience) {
        if (targetExperience == null) {
            return true;
        }
        boolean minOk = job.getExperienceMin() == null || job.getExperienceMin() <= targetExperience;
        boolean maxOk = job.getExperienceMax() == null || job.getExperienceMax() >= targetExperience;
        return minOk && maxOk;
    }

    private List<String> extractSkillsFromDescription(String description, List<String> configuredSkills) {
        if (description == null || description.isBlank() || configuredSkills == null || configuredSkills.isEmpty()) {
            return List.of();
        }
        Set<String> matched = new LinkedHashSet<>();
        for (String skill : configuredSkills) {
            String trimmed = skill.trim();
            if (!trimmed.isEmpty() && KeywordMatcher.containsKeyword(description, trimmed)) {
                matched.add(trimmed);
            }
        }
        return new ArrayList<>(matched);
    }

    private JobResponse toResponse(Job job, List<String> configuredSkills) {
        String description = job.getSource() == JobSource.LINKEDIN
                ? LinkedInPostExtractionUtil.cleanPrimaryPostContent(job.getJobDescription())
                : job.getJobDescription();
        return new JobResponse(
                job.getId(),
                job.getExternalJobId(),
                job.getTitle(),
                job.getCompanyName(),
                job.getLocation(),
                job.getExperienceMin(),
                job.getExperienceMax(),
                job.getSalaryMin(),
                job.getSalaryMax(),
                description,
                job.getJobUrl(),
                job.getPostedDate(),
                job.getSource(),
                extractSkillsFromDescription(description, configuredSkills),
                job.getCreatedAt()
        );
    }
}
