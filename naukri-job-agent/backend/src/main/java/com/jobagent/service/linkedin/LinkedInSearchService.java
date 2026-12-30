package com.jobagent.service.linkedin;

import com.jobagent.dto.HiringOpportunityResponse;
import com.jobagent.dto.HiringPostAnalysisResponse;
import com.jobagent.dto.HiringPostResponse;
import com.jobagent.dto.LinkedInPostImportRequest;
import com.jobagent.dto.LinkedInSearchConfigurationRequest;
import com.jobagent.dto.LinkedInSearchConfigurationResponse;
import com.jobagent.dto.LinkedInSearchExecutionResponse;
import com.jobagent.dto.LinkedInSearchFilter;
import com.jobagent.dto.LinkedInSearchRequest;
import com.jobagent.dto.RecruiterContactResponse;
import com.jobagent.dto.SourceCapabilitiesResponse;
import com.jobagent.entity.HiringOpportunity;
import com.jobagent.entity.HiringPost;
import com.jobagent.entity.Job;
import com.jobagent.entity.JobAnalysis;
import com.jobagent.entity.JobApplication;
import com.jobagent.entity.LinkedInSearchConfiguration;
import com.jobagent.entity.LinkedInSearchExecution;
import com.jobagent.entity.RecruiterContact;
import com.jobagent.entity.enums.ApplicationStatus;
import com.jobagent.entity.enums.JobSource;
import com.jobagent.entity.enums.LinkedInContentType;
import com.jobagent.entity.enums.SearchExecutionStatus;
import com.jobagent.exception.ApprovalViolationException;
import com.jobagent.exception.DuplicateResourceException;
import com.jobagent.exception.ResourceNotFoundException;
import com.jobagent.repository.ApplicationRepository;
import com.jobagent.repository.HiringOpportunityRepository;
import com.jobagent.repository.HiringPostRepository;
import com.jobagent.repository.JobAnalysisRepository;
import com.jobagent.repository.JobRepository;
import com.jobagent.repository.LinkedInSearchConfigurationRepository;
import com.jobagent.repository.LinkedInSearchExecutionRepository;
import com.jobagent.repository.RecruiterContactRepository;
import com.jobagent.util.LinkedInPostExtractionUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Orchestrates LinkedIn hiring post discovery, duplicate detection, search execution tracking,
 * cancellation, saved search configuration management, opportunity querying, and recruiter listing.
 */
@Service
public class LinkedInSearchService {

    private static final Logger log = LoggerFactory.getLogger(LinkedInSearchService.class);

    private final HiringPostRepository hiringPostRepository;
    private final HiringOpportunityRepository hiringOpportunityRepository;
    private final RecruiterContactRepository recruiterContactRepository;
    private final LinkedInSearchConfigurationRepository configRepository;
    private final LinkedInSearchExecutionRepository executionRepository;
    private final JobAnalysisRepository jobAnalysisRepository;
    private final JobRepository jobRepository;
    private final ApplicationRepository applicationRepository;
    private final JobSourceIntegrationService integrationService;
    private final HiringPostAnalysisService analysisService;
    private final LinkedInUrlAvailabilityChecker urlAvailabilityChecker;

    private final Map<String, AtomicBoolean> cancellationFlags = new ConcurrentHashMap<>();
    private final Map<String, Instant> recentQueries = new ConcurrentHashMap<>();

    public LinkedInSearchService(
            HiringPostRepository hiringPostRepository,
            HiringOpportunityRepository hiringOpportunityRepository,
            RecruiterContactRepository recruiterContactRepository,
            LinkedInSearchConfigurationRepository configRepository,
            LinkedInSearchExecutionRepository executionRepository,
            JobAnalysisRepository jobAnalysisRepository,
            JobRepository jobRepository,
            ApplicationRepository applicationRepository,
            JobSourceIntegrationService integrationService,
            HiringPostAnalysisService analysisService,
            LinkedInUrlAvailabilityChecker urlAvailabilityChecker) {
        this.hiringPostRepository = hiringPostRepository;
        this.hiringOpportunityRepository = hiringOpportunityRepository;
        this.recruiterContactRepository = recruiterContactRepository;
        this.configRepository = configRepository;
        this.executionRepository = executionRepository;
        this.jobAnalysisRepository = jobAnalysisRepository;
        this.jobRepository = jobRepository;
        this.applicationRepository = applicationRepository;
        this.integrationService = integrationService;
        this.analysisService = analysisService;
        this.urlAvailabilityChecker = urlAvailabilityChecker;
    }

    public SourceCapabilitiesResponse getCapabilities() {
        return integrationService.getLinkedInCapabilities();
    }

    @Transactional
    public LinkedInSearchExecutionResponse executeSearch(LinkedInSearchRequest request) {
        validateFilterRange(request.filter());
        LinkedInPostSearchProvider provider = integrationService.getActiveLinkedInProvider();
        SourceCapabilitiesResponse capabilities = provider.getCapabilities();

        String execId = UUID.randomUUID().toString();
        LinkedInSearchExecution execution = new LinkedInSearchExecution();
        execution.setId(execId);
        execution.setProviderName(provider.getProviderId());
        execution.setBooleanQuery(request.booleanQuery().trim());
        execution.setFiltersJson(toFiltersMap(request.filter()));
        execution.setStartedAt(Instant.now());

        if (!provider.isConfigured()) {
            execution.setStatus(SearchExecutionStatus.NOT_CONFIGURED);
            execution.setErrorMessage(capabilities.configurationHint());
            execution.setCompletedAt(Instant.now());
            executionRepository.save(execution);
            return toExecutionResponse(execution, capabilities.configurationHint(), List.of(), capabilities);
        }

        // Guard against accidental duplicate identical search clicks within 5 seconds
        LinkedInContentType requestedType = request.filter() != null && request.filter().contentType() != null
                ? request.filter().contentType()
                : LinkedInContentType.ALL;
        String dedupKey = request.booleanQuery().trim().toLowerCase(Locale.ROOT)
                + "|" + requestedType.name()
                + "|" + request.page();
        Instant lastRun = recentQueries.get(dedupKey);
        if (lastRun != null && lastRun.plusSeconds(5).isAfter(Instant.now())) {
            execution.setStatus(SearchExecutionStatus.RATE_LIMITED);
            execution.setErrorMessage("Duplicate search request ignored. Please wait a few seconds before retrying the same query.");
            execution.setCompletedAt(Instant.now());
            executionRepository.save(execution);
            return toExecutionResponse(execution, execution.getErrorMessage(), List.of(), capabilities);
        }
        recentQueries.put(dedupKey, Instant.now());

        AtomicBoolean cancelFlag = new AtomicBoolean(false);
        cancellationFlags.put(execId, cancelFlag);
        execution.setStatus(SearchExecutionStatus.RUNNING);
        executionRepository.save(execution);

        try {
            LinkedInPostSearchProvider.ProviderSearchResult result = provider.search(
                    request.booleanQuery(),
                    request.filter(),
                    request.page(),
                    request.maxResults(),
                    cancelFlag::get
            );

            int newPosts = 0;
            int duplicates = 0;
            int unavailableSkipped = 0;
            int opportunitiesCount = 0;
            List<HiringOpportunityResponse> extractedOpps = new ArrayList<>();

            for (LinkedInPostSearchProvider.DiscoveredPost discovered : result.posts()) {
                if (cancelFlag.get()) {
                    execution.setCancellationRequested(true);
                    break;
                }
                if (isDuplicatePost(JobSource.LINKEDIN, discovered.sourcePostId(), discovered.postUrl(), discovered.content())) {
                    duplicates++;
                    continue;
                }
                if (urlAvailabilityChecker.check(discovered.postUrl())
                        == LinkedInUrlAvailabilityChecker.AvailabilityStatus.UNAVAILABLE) {
                    unavailableSkipped++;
                    log.info("Skipping unavailable/login-walled LinkedIn URL: {}", discovered.postUrl());
                    continue;
                }
                LinkedInContentType itemType = discovered.contentType() != null
                        ? discovered.contentType()
                        : LinkedInPostExtractionUtil.classifyContentType(discovered.postUrl(), discovered.content());
                java.time.LocalDate effectiveDate = discovered.postedDate() != null
                        ? discovered.postedDate()
                        : LinkedInPostExtractionUtil.extractPostedDateFromLinkedInUrl(
                                discovered.sourcePostId(), discovered.postUrl());
                HiringPost post = persistNewPost(
                        JobSource.LINKEDIN,
                        itemType,
                        discovered.sourcePostId(),
                        discovered.postUrl(),
                        discovered.content(),
                        effectiveDate,
                        discovered.authorName(),
                        discovered.authorProfileUrl(),
                        discovered.authorDesignation(),
                        discovered.companyName(),
                        request.booleanQuery(),
                        provider.getProviderId()
                );
                newPosts++;

                analysisService.analyzeAndPersist(post, Boolean.TRUE.equals(request.runAiAnalysis()));
                List<HiringOpportunity> postOpps = hiringOpportunityRepository.findDetailedByPostId(post.getId());
                for (HiringOpportunity opp : postOpps) {
                    boolean typeMatches = requestedType == LinkedInContentType.ALL || opp.getContentType() == requestedType;
                    if (typeMatches && integrationService.matchesFilter(opp, request.filter())) {
                        opportunitiesCount++;
                        extractedOpps.add(toOpportunityResponse(opp));
                    }
                }
            }

            execution.setTotalDiscovered(result.posts().size());
            execution.setNewPostsSaved(newPosts);
            execution.setDuplicatesSkipped(duplicates);
            execution.setOpportunitiesExtracted(opportunitiesCount);
            execution.setPagesFetched(result.pagesFetched());
            execution.setCompletedAt(Instant.now());

            if (result.cancelled() || cancelFlag.get()) {
                execution.setStatus(SearchExecutionStatus.CANCELLED);
                execution.setCancellationRequested(true);
            } else if (result.rateLimited()) {
                execution.setStatus(SearchExecutionStatus.RATE_LIMITED);
                execution.setErrorMessage(result.message());
            } else if (!result.success()) {
                execution.setStatus(SearchExecutionStatus.FAILED);
                execution.setErrorMessage(result.message());
            } else {
                execution.setStatus(SearchExecutionStatus.COMPLETED);
            }
            executionRepository.save(execution);
            String finalMessage = result.message();
            if (unavailableSkipped > 0) {
                finalMessage = (finalMessage == null ? "" : finalMessage + " ")
                        + "Skipped " + unavailableSkipped + " unavailable or deleted LinkedIn link(s).";
            }
            return toExecutionResponse(execution, finalMessage, extractedOpps, capabilities);
        } finally {
            cancellationFlags.remove(execId);
        }
    }

    @Transactional
    public LinkedInSearchExecutionResponse cancelExecution(String executionId) {
        LinkedInSearchExecution execution = executionRepository.findById(executionId)
                .orElseThrow(() -> new ResourceNotFoundException("Search execution not found: " + executionId));
        AtomicBoolean flag = cancellationFlags.get(executionId);
        if (flag != null) {
            flag.set(true);
        }
        execution.setCancellationRequested(true);
        if (execution.getStatus() == SearchExecutionStatus.RUNNING) {
            execution.setStatus(SearchExecutionStatus.CANCELLED);
            execution.setCompletedAt(Instant.now());
        }
        executionRepository.save(execution);
        return toExecutionResponse(execution, "Cancellation requested.", List.of(), getCapabilities());
    }

    @Transactional(readOnly = true)
    public List<LinkedInSearchExecutionResponse> listRecentExecutions() {
        SourceCapabilitiesResponse caps = getCapabilities();
        return executionRepository.findTop20ByOrderByStartedAtDesc().stream()
                .map(exec -> toExecutionResponse(exec, exec.getErrorMessage(), List.of(), caps))
                .toList();
    }

    @Transactional
    public HiringPostResponse importPublicPost(LinkedInPostImportRequest request) {
        JobSource source = request.source() != null ? request.source() : JobSource.LINKEDIN;
        String normalizedUrl = LinkedInPostExtractionUtil.normalizeUrl(request.postUrl());
        if (request.postUrl() != null && !request.postUrl().isBlank() && normalizedUrl == null) {
            throw new IllegalArgumentException("Post URL must start with http:// or https:// and include a valid hostname.");
        }
        String postId = LinkedInPostExtractionUtil.extractSourcePostId(request.sourcePostId(), request.postUrl());
        if (isDuplicatePost(source, postId, request.postUrl(), request.content())) {
            throw new DuplicateResourceException("This LinkedIn hiring post has already been imported.");
        }

        String cleanedContent = LinkedInPostExtractionUtil.cleanPrimaryPostContent(request.content().trim());
        LinkedInContentType contentType = request.contentType() != null && request.contentType() != LinkedInContentType.ALL
                ? request.contentType()
                : LinkedInPostExtractionUtil.classifyContentType(request.postUrl(), cleanedContent);
        java.time.LocalDate effectiveDate = request.postedDate() != null
                ? request.postedDate()
                : LinkedInPostExtractionUtil.extractPostedDateFromLinkedInUrl(postId, request.postUrl());
        HiringPost post = persistNewPost(
                source,
                contentType,
                postId,
                request.postUrl(),
                cleanedContent,
                effectiveDate,
                request.authorName(),
                request.authorProfileUrl(),
                request.authorDesignation(),
                request.companyName(),
                request.searchQuery(),
                "MANUAL_PUBLIC_POST_IMPORT"
        );

        analysisService.analyzeAndPersist(post, Boolean.TRUE.equals(request.runAiAnalysis()));
        return getPostById(post.getId());
    }

    @Transactional(readOnly = true)
    public List<HiringPostResponse> listPosts(String query, Integer postedWithinDays) {
        return listPosts(query, postedWithinDays, null);
    }

    @Transactional(readOnly = true)
    public List<HiringPostResponse> listPosts(String query, Integer postedWithinDays, LinkedInContentType contentType) {
        List<HiringPost> posts = hiringPostRepository.findAllByOrderByCreatedAtDesc();
        return posts.stream()
                .filter(p -> contentType == null || contentType == LinkedInContentType.ALL || p.getContentType() == contentType)
                .filter(p -> query == null || query.isBlank()
                        || p.getContent().toLowerCase(Locale.ROOT).contains(query.trim().toLowerCase(Locale.ROOT))
                        || (p.getCompanyName() != null && p.getCompanyName().toLowerCase(Locale.ROOT).contains(query.trim().toLowerCase(Locale.ROOT))))
                .filter(p -> postedWithinDays == null || postedWithinDays <= 0
                        || (p.getPostedDate() != null && !p.getPostedDate().isBefore(java.time.LocalDate.now().minusDays(postedWithinDays))))
                .map(this::toPostResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public HiringPostResponse getPostById(Long id) {
        HiringPost post = hiringPostRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring post not found with id: " + id));
        return toPostResponse(post);
    }

    @Transactional
    public HiringPostAnalysisResponse analyzePost(Long id) {
        return analysisService.analyzePost(id);
    }

    @Transactional(readOnly = true)
    public List<HiringOpportunityResponse> listOpportunities(
            String title,
            String company,
            String location,
            Integer experienceMin,
            Integer experienceMax,
            Integer postedWithinDays,
            Boolean shortlistedOnly) {
        return listOpportunities(title, company, location, experienceMin, experienceMax, postedWithinDays, shortlistedOnly, null);
    }

    @Transactional(readOnly = true)
    public List<HiringOpportunityResponse> listOpportunities(
            String title,
            String company,
            String location,
            Integer experienceMin,
            Integer experienceMax,
            Integer postedWithinDays,
            Boolean shortlistedOnly,
            LinkedInContentType contentType) {
        return hiringOpportunityRepository.findAllDetailedOrderByCreatedAtDesc().stream()
                .filter(o -> contentType == null || contentType == LinkedInContentType.ALL || o.getContentType() == contentType)
                .filter(o -> title == null || title.isBlank()
                        || o.getJobTitle().toLowerCase(Locale.ROOT).contains(title.trim().toLowerCase(Locale.ROOT)))
                .filter(o -> company == null || company.isBlank()
                        || (o.getCompanyName() != null && o.getCompanyName().toLowerCase(Locale.ROOT).contains(company.trim().toLowerCase(Locale.ROOT))))
                .filter(o -> location == null || location.isBlank()
                        || integrationService.matchesLocations(o, List.of(location.split(","))))
                .filter(o -> integrationService.matchesExperienceRange(o, experienceMin, experienceMax))
                .filter(o -> matchesEffectivePostedWithinDays(o, postedWithinDays))
                .filter(o -> !Boolean.TRUE.equals(shortlistedOnly) || Boolean.TRUE.equals(o.getShortlisted()))
                .map(this::toOpportunityResponse)
                .toList();
    }

    private boolean matchesEffectivePostedWithinDays(HiringOpportunity opp, Integer postedWithinDays) {
        if (postedWithinDays == null || postedWithinDays <= 0) {
            return true;
        }
        java.time.LocalDate effectiveDate = resolveEffectivePostedDate(opp);
        if (effectiveDate == null) {
            return false;
        }
        return !effectiveDate.isBefore(java.time.LocalDate.now().minusDays(postedWithinDays));
    }

    private java.time.LocalDate resolveEffectivePostedDate(HiringOpportunity opp) {
        if (opp.getPostedDate() != null) {
            return opp.getPostedDate();
        }
        HiringPost post = opp.getHiringPost();
        if (post == null) {
            return null;
        }
        if (post.getPostedDate() != null) {
            return post.getPostedDate();
        }
        return LinkedInPostExtractionUtil.extractPostedDateFromLinkedInUrl(
                post.getSourcePostId(), post.getPostUrl());
    }

    @Transactional
    public HiringOpportunityResponse toggleShortlist(Long opportunityId, Boolean shortlisted) {
        HiringOpportunity opp = hiringOpportunityRepository.findById(opportunityId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring opportunity not found with id: " + opportunityId));
        boolean next = shortlisted != null ? shortlisted : !Boolean.TRUE.equals(opp.getShortlisted());
        opp.setShortlisted(next);
        hiringOpportunityRepository.save(opp);
        return toOpportunityResponse(opp);
    }

    @Transactional
    public void deleteOpportunity(Long opportunityId) {
        HiringOpportunity opp = hiringOpportunityRepository.findById(opportunityId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring opportunity not found with id: " + opportunityId));

        Job linkedJob = opp.getJob();
        if (linkedJob != null) {
            JobApplication application = applicationRepository.findByJobId(linkedJob.getId()).orElse(null);
            if (application != null) {
                if (application.getApplicationStatus() == ApplicationStatus.APPLIED) {
                    throw new ApprovalViolationException(
                            "Cannot delete '" + opp.getJobTitle() + "' because an application has already been submitted. "
                                    + "Applied job history must be preserved.");
                }
                applicationRepository.delete(application);
                applicationRepository.flush();
            }
        }

        Long postId = opp.getHiringPost() != null ? opp.getHiringPost().getId() : null;
        hiringOpportunityRepository.delete(opp);
        hiringOpportunityRepository.flush();

        if (linkedJob != null) {
            jobRepository.delete(linkedJob);
            jobRepository.flush();
        }

        // Remove the parent HiringPost if no remaining opportunities reference it
        if (postId != null && hiringOpportunityRepository.findByHiringPostIdOrderByIdAsc(postId).isEmpty()) {
            hiringPostRepository.findById(postId).ifPresent(hiringPostRepository::delete);
        }

        log.info("Deleted LinkedIn opportunity id={} title='{}'", opportunityId, opp.getJobTitle());
    }

    @Transactional(readOnly = true)
    public List<RecruiterContactResponse> listRecruiters(String company, Boolean hasEmail) {
        return recruiterContactRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(r -> company == null || company.isBlank()
                        || (r.getCompanyName() != null && r.getCompanyName().toLowerCase(Locale.ROOT).contains(company.trim().toLowerCase(Locale.ROOT))))
                .filter(r -> !Boolean.TRUE.equals(hasEmail) || (r.getEmail() != null && !r.getEmail().isBlank()))
                .map(this::toRecruiterResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<LinkedInSearchConfigurationResponse> listConfigurations() {
        return configRepository.findAllByOrderByIsDefaultDescUpdatedAtDesc().stream()
                .map(this::toConfigResponse)
                .toList();
    }

    @Transactional
    public LinkedInSearchConfigurationResponse saveConfiguration(LinkedInSearchConfigurationRequest request) {
        if (request.experienceMin() != null && request.experienceMax() != null
                && request.experienceMax() < request.experienceMin()) {
            throw new IllegalArgumentException("Maximum experience cannot be less than minimum experience.");
        }
        if (Boolean.TRUE.equals(request.isDefault())) {
            configRepository.findFirstByIsDefaultTrue().ifPresent(existing -> {
                existing.setIsDefault(false);
                configRepository.save(existing);
            });
        }
        LinkedInSearchConfiguration entity = new LinkedInSearchConfiguration();
        entity.setName(request.name().trim());
        entity.setBooleanQuery(request.booleanQuery().trim());
        entity.setSearchType(request.searchType());
        entity.setContentType(request.contentType() != null ? request.contentType() : LinkedInContentType.ALL);
        entity.setDatePosted(request.datePosted());
        entity.setCustomDateFrom(request.customDateFrom());
        entity.setCustomDateTo(request.customDateTo());
        entity.setPostedBy(request.postedBy());
        entity.setLocations(request.locations());
        entity.setExperienceMin(request.experienceMin());
        entity.setExperienceMax(request.experienceMax());
        entity.setIsDefault(request.isDefault());
        return toConfigResponse(configRepository.save(entity));
    }

    @Transactional
    public void deleteConfiguration(Long id) {
        LinkedInSearchConfiguration entity = configRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Search configuration not found with id: " + id));
        configRepository.delete(entity);
    }

    public boolean isDuplicatePost(JobSource source, String sourcePostId, String postUrl, String content) {
        if (sourcePostId != null && !sourcePostId.isBlank()
                && hiringPostRepository.existsBySourceAndSourcePostId(source, sourcePostId.trim())) {
            return true;
        }
        String normalizedUrl = LinkedInPostExtractionUtil.normalizeUrl(postUrl);
        if (normalizedUrl != null) {
            String urlHash = LinkedInPostExtractionUtil.sha256(normalizedUrl);
            if (hiringPostRepository.existsByPostUrlHash(urlHash)) {
                return true;
            }
        }
        String contentHash = LinkedInPostExtractionUtil.sha256(LinkedInPostExtractionUtil.normalizeContent(content));
        return contentHash != null && hiringPostRepository.existsByContentHash(contentHash);
    }

    private HiringPost persistNewPost(
            JobSource source,
            LinkedInContentType contentType,
            String sourcePostId,
            String postUrl,
            String content,
            java.time.LocalDate postedDate,
            String authorName,
            String authorProfileUrl,
            String authorDesignation,
            String companyName,
            String searchQuery,
            String searchProvider) {
        HiringPost post = new HiringPost();
        post.setSource(source);
        post.setContentType(contentType != null && contentType != LinkedInContentType.ALL ? contentType : LinkedInContentType.POSTS);
        post.setSourcePostId(sourcePostId != null && !sourcePostId.isBlank() ? sourcePostId.trim() : null);
        post.setPostUrl(postUrl != null && !postUrl.isBlank() ? postUrl.trim() : null);
        String normalizedUrl = LinkedInPostExtractionUtil.normalizeUrl(postUrl);
        post.setPostUrlHash(normalizedUrl != null ? LinkedInPostExtractionUtil.sha256(normalizedUrl) : null);
        post.setContent(content);
        post.setContentHash(LinkedInPostExtractionUtil.sha256(LinkedInPostExtractionUtil.normalizeContent(content)));
        post.setPostedDate(postedDate);
        post.setAuthorName(blankToNull(authorName));
        post.setAuthorProfileUrl(blankToNull(authorProfileUrl));
        post.setAuthorDesignation(blankToNull(authorDesignation));
        post.setCompanyName(blankToNull(companyName));
        post.setSearchQuery(blankToNull(searchQuery));
        post.setSearchProvider(searchProvider);
        post.setExtractionTimestamp(Instant.now());
        return hiringPostRepository.save(post);
    }

    private HiringPostResponse toPostResponse(HiringPost post) {
        List<HiringOpportunityResponse> opps = hiringOpportunityRepository.findDetailedByPostId(post.getId())
                .stream()
                .map(this::toOpportunityResponse)
                .toList();
        return new HiringPostResponse(
                post.getId(),
                post.getSource(),
                post.getContentType(),
                post.getSourcePostId(),
                post.getPostUrl(),
                LinkedInPostExtractionUtil.cleanPrimaryPostContent(post.getContent()),
                post.getPostedDate(),
                post.getAuthorName(),
                post.getAuthorProfileUrl(),
                post.getAuthorDesignation(),
                post.getAuthorType(),
                post.getCompanyName(),
                post.getSearchQuery(),
                post.getSearchProvider(),
                post.getExtractionTimestamp(),
                post.getIsGenuineHiring(),
                post.getAiAnalyzed(),
                post.getAiAnalysisSource(),
                post.getAiSummary(),
                post.getAiMissingInfo(),
                post.getAiConfidenceScores(),
                post.getAiAnalyzedAt(),
                opps,
                post.getCreatedAt()
        );
    }

    private HiringOpportunityResponse toOpportunityResponse(HiringOpportunity opp) {
        HiringPost post = opp.getHiringPost();
        RecruiterContact rec = opp.getRecruiterContact();
        Long jobId = opp.getJob() != null ? opp.getJob().getId() : null;

        JobAnalysis latestAnalysis = jobId == null
                ? null
                : jobAnalysisRepository.findFirstByJobIdOrderByCreatedAtDesc(jobId).orElse(null);

        return new HiringOpportunityResponse(
                opp.getId(),
                post.getId(),
                jobId,
                opp.getContentType(),
                opp.getJobTitle(),
                opp.getCompanyName(),
                opp.getLocation(),
                opp.getExperienceMin(),
                opp.getExperienceMax(),
                opp.getEmploymentType(),
                opp.getWorkMode(),
                opp.getSalaryText(),
                opp.getRequiredSkills(),
                opp.getHiringSummary(),
                opp.getSource(),
                resolveEffectivePostedDate(opp),
                opp.getShortlisted(),
                opp.getConfidenceScore(),
                post.getPostUrl(),
                LinkedInPostExtractionUtil.sanitizeSnippet(
                        LinkedInPostExtractionUtil.cleanPrimaryPostContent(post.getContent()), 240),
                post.getAuthorName(),
                post.getAuthorProfileUrl(),
                post.getExtractionTimestamp(),
                post.getAiAnalyzed(),
                post.getIsGenuineHiring(),
                rec == null ? null : toRecruiterResponse(rec),
                latestAnalysis == null ? null : latestAnalysis.getMatchScore(),
                latestAnalysis == null ? null : latestAnalysis.getRecommendation(),
                latestAnalysis == null ? List.of() : latestAnalysis.getMatchingSkills(),
                latestAnalysis == null ? List.of() : latestAnalysis.getMissingSkills(),
                latestAnalysis == null ? null : latestAnalysis.getExperienceMatch(),
                opp.getCreatedAt()
        );
    }

    private RecruiterContactResponse toRecruiterResponse(RecruiterContact r) {
        return new RecruiterContactResponse(
                r.getId(),
                r.getName(),
                r.getLinkedinProfileUrl(),
                r.getDesignation(),
                r.getCompanyName(),
                r.getEmail(),
                r.getPhone(),
                r.getSource(),
                r.getSourcePostUrl(),
                r.getEmailValid(),
                r.getPhoneValid(),
                r.getCreatedAt()
        );
    }

    private LinkedInSearchConfigurationResponse toConfigResponse(LinkedInSearchConfiguration c) {
        return new LinkedInSearchConfigurationResponse(
                c.getId(),
                c.getName(),
                c.getBooleanQuery(),
                c.getSearchType(),
                c.getContentType(),
                c.getDatePosted(),
                c.getCustomDateFrom(),
                c.getCustomDateTo(),
                c.getPostedBy(),
                c.getLocations(),
                c.getExperienceMin(),
                c.getExperienceMax(),
                c.getIsDefault(),
                c.getCreatedAt(),
                c.getUpdatedAt()
        );
    }

    private LinkedInSearchExecutionResponse toExecutionResponse(
            LinkedInSearchExecution exec,
            String message,
            List<HiringOpportunityResponse> opps,
            SourceCapabilitiesResponse caps) {
        return new LinkedInSearchExecutionResponse(
                exec.getId(),
                exec.getProviderName(),
                caps.configured(),
                exec.getBooleanQuery(),
                exec.getStatus(),
                message,
                exec.getTotalDiscovered(),
                exec.getNewPostsSaved(),
                exec.getDuplicatesSkipped(),
                exec.getOpportunitiesExtracted(),
                exec.getPagesFetched(),
                exec.getErrorMessage(),
                Boolean.TRUE.equals(exec.getCancellationRequested()),
                exec.getStartedAt(),
                exec.getCompletedAt(),
                opps,
                caps
        );
    }

    private void validateFilterRange(LinkedInSearchFilter filter) {
        if (filter == null) return;
        if (filter.experienceMin() != null && filter.experienceMax() != null
                && filter.experienceMax() < filter.experienceMin()) {
            throw new IllegalArgumentException("Maximum experience cannot be less than minimum experience.");
        }
        if (filter.customDateFrom() != null && filter.customDateTo() != null
                && filter.customDateTo().isBefore(filter.customDateFrom())) {
            throw new IllegalArgumentException("Custom end date cannot be earlier than start date.");
        }
    }

    private Map<String, Object> toFiltersMap(LinkedInSearchFilter filter) {
        Map<String, Object> map = new LinkedHashMap<>();
        if (filter == null) return map;
        map.put("searchType", filter.searchType().name());
        map.put("contentType", filter.contentType().name());
        map.put("datePosted", filter.datePosted().name());
        map.put("postedBy", filter.postedBy().name());
        map.put("locations", filter.locations());
        if (filter.experienceMin() != null) map.put("experienceMin", filter.experienceMin());
        if (filter.experienceMax() != null) map.put("experienceMax", filter.experienceMax());
        return map;
    }

    private String blankToNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }
}
