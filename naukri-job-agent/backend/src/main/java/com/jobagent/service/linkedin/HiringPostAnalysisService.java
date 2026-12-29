package com.jobagent.service.linkedin;

import com.jobagent.ai.AiAnalysisGateway;
import com.jobagent.dto.HiringPostAnalysisResponse;
import com.jobagent.dto.HiringPostAnalysisResponse.ExtractedPosition;
import com.jobagent.dto.HiringPostAnalysisResponse.ExtractedRecruiter;
import com.jobagent.entity.HiringOpportunity;
import com.jobagent.entity.HiringPost;
import com.jobagent.entity.Job;
import com.jobagent.entity.RecruiterContact;
import com.jobagent.entity.enums.JobSource;
import com.jobagent.entity.enums.LinkedInContentType;
import com.jobagent.entity.enums.WorkMode;
import com.jobagent.exception.AiProcessingException;
import com.jobagent.exception.ResourceNotFoundException;
import com.jobagent.repository.HiringOpportunityRepository;
import com.jobagent.repository.HiringPostRepository;
import com.jobagent.repository.JobRepository;
import com.jobagent.util.LinkedInPostExtractionUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Analyzes LinkedIn hiring posts using the existing Spring AI integration,
 * with strict validation and deterministic fallback when AI is unavailable.
 * Extracts multiple positions from a single post as separate HiringOpportunity
 * records linked to the same HiringPost and reused Job records.
 */
@Service
public class HiringPostAnalysisService {

    private static final Logger log = LoggerFactory.getLogger(HiringPostAnalysisService.class);
    private static final String SOURCE_SPRING_AI = "SPRING_AI";
    private static final String SOURCE_FALLBACK = "DETERMINISTIC_FALLBACK";

    private final HiringPostRepository hiringPostRepository;
    private final HiringOpportunityRepository hiringOpportunityRepository;
    private final JobRepository jobRepository;
    private final AiAnalysisGateway aiAnalysisGateway;
    private final LinkedInPostExtractionService extractionService;
    private final RecruiterContactExtractionService contactExtractionService;

    public HiringPostAnalysisService(
            HiringPostRepository hiringPostRepository,
            HiringOpportunityRepository hiringOpportunityRepository,
            JobRepository jobRepository,
            AiAnalysisGateway aiAnalysisGateway,
            LinkedInPostExtractionService extractionService,
            RecruiterContactExtractionService contactExtractionService) {
        this.hiringPostRepository = hiringPostRepository;
        this.hiringOpportunityRepository = hiringOpportunityRepository;
        this.jobRepository = jobRepository;
        this.aiAnalysisGateway = aiAnalysisGateway;
        this.extractionService = extractionService;
        this.contactExtractionService = contactExtractionService;
    }

    @Transactional
    public HiringPostAnalysisResponse analyzePost(Long postId) {
        HiringPost post = hiringPostRepository.findById(postId)
                .orElseThrow(() -> new ResourceNotFoundException("Hiring post not found with id: " + postId));
        return analyzeAndPersist(post, true);
    }

    @Transactional
    public HiringPostAnalysisResponse analyzeAndPersist(HiringPost post, boolean allowAi) {
        HiringPostAnalysisResponse analysis = runAnalysis(post, allowAi);
        Instant now = Instant.now();

        // Save recruiter contact strictly from verified public data (never fabricated)
        ExtractedRecruiter rec = analysis.recruiter();
        RecruiterContact contact = contactExtractionService.extractAndSaveContact(
                post,
                rec == null ? null : rec.name(),
                rec == null ? null : rec.designation(),
                rec == null ? null : rec.companyName(),
                rec == null ? null : rec.linkedinProfileUrl(),
                rec == null ? null : rec.email(),
                rec == null ? null : rec.phone()
        );

        // Update post metadata and AI analysis record
        post.setIsGenuineHiring(analysis.genuineHiringOpportunity());
        post.setAiAnalyzed(true);
        post.setAiAnalysisSource(analysis.analysisSource());
        post.setAiSummary(analysis.hiringSummary());
        post.setAiMissingInfo(analysis.missingOrAmbiguousInfo());
        post.setAiConfidenceScores(analysis.confidenceScores());
        post.setAiAnalyzedAt(now);
        if (post.getCompanyName() == null && !analysis.positions().isEmpty()
                && analysis.positions().getFirst().companyName() != null) {
            post.setCompanyName(analysis.positions().getFirst().companyName());
        }
        Map<String, Object> raw = new LinkedHashMap<>();
        raw.put("genuineHiringOpportunity", analysis.genuineHiringOpportunity());
        raw.put("analysisSource", analysis.analysisSource());
        raw.put("hiringSummary", analysis.hiringSummary());
        raw.put("positionCount", analysis.positions().size());
        post.setAiRawAnalysis(raw);
        hiringPostRepository.save(post);

        // Persist each extracted position as its own HiringOpportunity linked to a reused Job row
        for (ExtractedPosition pos : analysis.positions()) {
            upsertOpportunityAndJob(post, pos, contact, analysis.hiringSummary());
        }

        return new HiringPostAnalysisResponse(
                post.getId(),
                analysis.genuineHiringOpportunity(),
                analysis.analysisSource(),
                analysis.hiringSummary(),
                analysis.positions(),
                rec,
                analysis.missingOrAmbiguousInfo(),
                analysis.confidenceScores(),
                now
        );
    }

    private HiringPostAnalysisResponse runAnalysis(HiringPost post, boolean allowAi) {
        if (post.getContentType() == LinkedInContentType.GROUPS) {
            var group = extractionService.extractGroup(post.getContent(), post.getCompanyName());
            post.setAuthorType("GROUP");
            Map<String, Double> conf = new LinkedHashMap<>();
            conf.put("overall", 0.85);
            return new HiringPostAnalysisResponse(
                    post.getId(),
                    false,
                    SOURCE_FALLBACK,
                    group.summary(),
                    group.positions(),
                    null,
                    List.of(),
                    conf,
                    Instant.now()
            );
        }
        if (allowAi && aiAnalysisGateway.isAvailable()) {
            try {
                HiringPostAnalysisResponse aiResult = aiAnalysisGateway.analyzeHiringPost(post);
                // Re-verify any AI-extracted email/phone against literal post content to prevent hallucination
                ExtractedRecruiter safeRecruiter = verifyRecruiterAgainstPostText(post, aiResult.recruiter());
                return new HiringPostAnalysisResponse(
                        post.getId(),
                        aiResult.genuineHiringOpportunity(),
                        SOURCE_SPRING_AI,
                        aiResult.hiringSummary(),
                        aiResult.positions(),
                        safeRecruiter,
                        aiResult.missingOrAmbiguousInfo(),
                        aiResult.confidenceScores(),
                        aiResult.analyzedAt()
                );
            } catch (AiProcessingException ex) {
                log.warn("Spring AI hiring post analysis failed for post id={}; falling back to deterministic extractor: {}",
                        post.getId(), ex.getMessage());
            }
        }

        // Deterministic extraction fallback
        var det = extractionService.extract(post.getContent(), post.getCompanyName(), post.getAuthorDesignation());
        if (post.getAuthorType() == null || post.getAuthorType().isBlank()) {
            post.setAuthorType(det.authorType());
        }
        String email = LinkedInPostExtractionUtil.extractFirstPublicEmail(post.getContent());
        String phone = LinkedInPostExtractionUtil.extractFirstPublicPhone(post.getContent());
        ExtractedRecruiter recruiter = new ExtractedRecruiter(
                post.getAuthorName(),
                post.getAuthorDesignation(),
                det.companyName(),
                post.getAuthorProfileUrl(),
                email,
                phone
        );
        Map<String, Double> conf = new LinkedHashMap<>();
        conf.put("overall", det.genuineHiringOpportunity() ? 0.65 : 0.35);
        conf.put("jobTitle", 0.65);
        conf.put("experience", det.positions().stream().anyMatch(p -> p.experienceMin() != null) ? 0.70 : 0.0);
        conf.put("location", det.positions().stream().anyMatch(p -> p.location() != null) ? 0.75 : 0.0);
        conf.put("skills", det.positions().stream().anyMatch(p -> !p.requiredSkills().isEmpty()) ? 0.75 : 0.0);
        conf.put("contact", (email != null || phone != null) ? 0.90 : 0.0);

        return new HiringPostAnalysisResponse(
                post.getId(),
                det.genuineHiringOpportunity(),
                SOURCE_FALLBACK,
                det.summary(),
                det.positions(),
                recruiter,
                det.missingInfo(),
                conf,
                Instant.now()
        );
    }

    /**
     * Strict anti-hallucination check: AI-returned email/phone must literally appear in the post content.
     */
    private ExtractedRecruiter verifyRecruiterAgainstPostText(HiringPost post, ExtractedRecruiter aiRec) {
        String contentLower = post.getContent() == null ? "" : post.getContent().toLowerCase();
        String verifiedEmail = null;
        String verifiedPhone = null;

        if (aiRec != null && aiRec.email() != null && !aiRec.email().isBlank()) {
            String candidate = aiRec.email().trim().toLowerCase();
            if (LinkedInPostExtractionUtil.isValidEmail(candidate) && contentLower.contains(candidate)) {
                verifiedEmail = candidate;
            }
        }
        if (verifiedEmail == null) {
            verifiedEmail = LinkedInPostExtractionUtil.extractFirstPublicEmail(post.getContent());
        }

        if (aiRec != null && aiRec.phone() != null && !aiRec.phone().isBlank()) {
            String digits = aiRec.phone().replaceAll("\\D", "");
            String postDigits = post.getContent() == null ? "" : post.getContent().replaceAll("\\D", "");
            if (LinkedInPostExtractionUtil.isValidPhone(aiRec.phone()) && !digits.isEmpty() && postDigits.contains(digits)) {
                verifiedPhone = aiRec.phone().trim();
            }
        }
        if (verifiedPhone == null) {
            verifiedPhone = LinkedInPostExtractionUtil.extractFirstPublicPhone(post.getContent());
        }

        return new ExtractedRecruiter(
                aiRec != null && aiRec.name() != null ? aiRec.name() : post.getAuthorName(),
                aiRec != null && aiRec.designation() != null ? aiRec.designation() : post.getAuthorDesignation(),
                aiRec != null && aiRec.companyName() != null ? aiRec.companyName() : post.getCompanyName(),
                aiRec != null && aiRec.linkedinProfileUrl() != null ? aiRec.linkedinProfileUrl() : post.getAuthorProfileUrl(),
                verifiedEmail,
                verifiedPhone
        );
    }

    private HiringOpportunity upsertOpportunityAndJob(
            HiringPost post,
            ExtractedPosition pos,
            RecruiterContact contact,
            String postSummary) {

        String title = pos.jobTitle().trim();
        if (title.length() > 255) title = title.substring(0, 255);
        String normalizedTitle = LinkedInPostExtractionUtil.normalizeJobTitle(title);

        HiringOpportunity opp = hiringOpportunityRepository
                .findByHiringPostIdAndNormalizedTitle(post.getId(), normalizedTitle)
                .orElseGet(HiringOpportunity::new);

        opp.setHiringPost(post);
        opp.setJobTitle(title);
        opp.setNormalizedTitle(normalizedTitle);
        opp.setCompanyName(pos.companyName() != null ? pos.companyName() : post.getCompanyName());
        opp.setLocation(pos.location());
        opp.setExperienceMin(pos.experienceMin());
        opp.setExperienceMax(pos.experienceMax());
        opp.setEmploymentType(pos.employmentType());
        opp.setWorkMode(pos.workMode() != null ? pos.workMode() : WorkMode.UNKNOWN);
        opp.setSalaryText(pos.salaryText());
        opp.setRequiredSkills(pos.requiredSkills() == null ? new ArrayList<>() : pos.requiredSkills());
        opp.setHiringSummary(pos.summary() != null && !pos.summary().isBlank() ? pos.summary() : postSummary);
        opp.setSource(post.getSource() != null ? post.getSource() : JobSource.LINKEDIN);
        opp.setContentType(post.getContentType() != null ? post.getContentType() : LinkedInContentType.POSTS);
        opp.setPostedDate(post.getPostedDate());
        opp.setRecruiterContact(contact);
        if (pos.confidence() != null) {
            opp.setConfidenceScore(BigDecimal.valueOf(pos.confidence()));
        }

        // Groups are community listings, not individual job applications, so don't create Job rows for them
        if (opp.getContentType() == LinkedInContentType.GROUPS) {
            opp.setJob(null);
            return hiringOpportunityRepository.save(opp);
        }

        // Reuse or create linked Job record so existing Resume Matching & Review workflow work seamlessly
        Job linkedJob = opp.getJob();
        if (linkedJob == null) {
            linkedJob = findOrCreateLinkedJob(post, opp, normalizedTitle);
            opp.setJob(linkedJob);
        } else {
            syncJobFields(linkedJob, post, opp);
            jobRepository.save(linkedJob);
        }

        return hiringOpportunityRepository.save(opp);
    }

    private Job findOrCreateLinkedJob(HiringPost post, HiringOpportunity opp, String normalizedTitle) {
        String extId = buildExternalJobId(post, normalizedTitle);
        Job existing = jobRepository.findBySourceAndExternalJobId(JobSource.LINKEDIN, extId).orElse(null);
        if (existing != null) {
            syncJobFields(existing, post, opp);
            return jobRepository.save(existing);
        }
        Job job = new Job();
        job.setExternalJobId(extId);
        job.setSource(JobSource.LINKEDIN);
        syncJobFields(job, post, opp);
        return jobRepository.save(job);
    }

    private void syncJobFields(Job job, HiringPost post, HiringOpportunity opp) {
        job.setTitle(opp.getJobTitle());
        String company = opp.getCompanyName();
        job.setCompanyName(company != null && !company.isBlank() ? company : "LinkedIn Hiring Post");
        job.setLocation(opp.getLocation());
        job.setExperienceMin(opp.getExperienceMin());
        job.setExperienceMax(opp.getExperienceMax());
        job.setJobDescription(post.getContent());
        job.setJobUrl(post.getPostUrl());
        job.setPostedDate(post.getPostedDate());
        job.setSource(JobSource.LINKEDIN);
    }

    private String buildExternalJobId(HiringPost post, String normalizedTitle) {
        String base = post.getSourcePostId() != null && !post.getSourcePostId().isBlank()
                ? "li-" + post.getSourcePostId()
                : "li-post-" + post.getId();
        String hashSuffix = LinkedInPostExtractionUtil.sha256(normalizedTitle).substring(0, 8);
        String combined = base + "-" + hashSuffix;
        return combined.length() > 150 ? combined.substring(0, 150) : combined;
    }
}
