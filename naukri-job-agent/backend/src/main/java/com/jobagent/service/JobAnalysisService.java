package com.jobagent.service;

import com.jobagent.ai.AiAnalysisGateway;
import com.jobagent.ai.AiJobExtraction;
import com.jobagent.dto.JobAnalysisResponse;
import com.jobagent.dto.ScoreBreakdown;
import com.jobagent.entity.Job;
import com.jobagent.entity.JobAnalysis;
import com.jobagent.entity.Resume;
import com.jobagent.entity.User;
import com.jobagent.entity.UserPreference;
import com.jobagent.exception.AiProcessingException;
import com.jobagent.exception.ResourceNotFoundException;
import com.jobagent.repository.JobAnalysisRepository;
import com.jobagent.repository.JobRepository;
import com.jobagent.repository.ResumeRepository;
import com.jobagent.repository.UserPreferenceRepository;
import com.jobagent.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class JobAnalysisService {

    private static final Logger log = LoggerFactory.getLogger(JobAnalysisService.class);
    private static final String DEFAULT_USER_EMAIL = "candidate@local.jobagent";
    private static final String SOURCE_SPRING_AI = "SPRING_AI";
    private static final String SOURCE_FALLBACK = "DETERMINISTIC_FALLBACK";

    private final JobRepository jobRepository;
    private final ResumeRepository resumeRepository;
    private final JobAnalysisRepository jobAnalysisRepository;
    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final AiAnalysisGateway aiAnalysisGateway;
    private final ResumeMatchingService matchingService;

    public JobAnalysisService(
            JobRepository jobRepository,
            ResumeRepository resumeRepository,
            JobAnalysisRepository jobAnalysisRepository,
            UserRepository userRepository,
            UserPreferenceRepository preferenceRepository,
            AiAnalysisGateway aiAnalysisGateway,
            ResumeMatchingService matchingService) {
        this.jobRepository = jobRepository;
        this.resumeRepository = resumeRepository;
        this.jobAnalysisRepository = jobAnalysisRepository;
        this.userRepository = userRepository;
        this.preferenceRepository = preferenceRepository;
        this.aiAnalysisGateway = aiAnalysisGateway;
        this.matchingService = matchingService;
    }

    @Transactional
    public JobAnalysisResponse analyzeJob(Long jobId, Long requestedResumeId) {
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("Job not found with id: " + jobId));
        User user = getDefaultUser();
        UserPreference preferences = preferenceRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "User preferences not found. Verify Flyway migration V3 has been applied."));
        Resume resume = resolveResume(user.getId(), requestedResumeId);

        String analysisSource;
        List<String> matchingSkills;
        List<String> missingSkills;
        Integer aiMinExp = null;
        Integer aiMaxExp = null;
        List<String> otherRequirements = List.of();
        String explanation;

        if (aiAnalysisGateway.isAvailable()) {
            try {
                AiJobExtraction extraction = aiAnalysisGateway.analyzeJob(job, resume);
                analysisSource = SOURCE_SPRING_AI;
                matchingSkills = extraction.matchingSkills();
                missingSkills = extraction.missingSkills();
                aiMinExp = extraction.requiredMinExperience();
                aiMaxExp = extraction.requiredMaxExperience();
                otherRequirements = extraction.otherRequirements();
                explanation = extraction.explanation();
            } catch (AiProcessingException ex) {
                log.warn("AI analysis rejected/failed for job id={}; falling back to deterministic scoring: {}",
                        jobId, ex.getMessage());
                var fallback = matchingService.compareSkillsDeterministically(job, resume, preferences);
                analysisSource = SOURCE_FALLBACK;
                matchingSkills = fallback.matchingSkills();
                missingSkills = fallback.missingSkills();
                explanation = "AI response was unavailable or failed validation (" + ex.getMessage()
                        + "). Used deterministic local skill and preference matching.";
            }
        } else {
            var comparison = matchingService.compareSkillsDeterministically(job, resume, preferences);
            analysisSource = SOURCE_FALLBACK;
            matchingSkills = comparison.matchingSkills();
            missingSkills = comparison.missingSkills();
            explanation = "Spring AI API key is not configured. Calculated match deterministically "
                    + "from your resume text and configured job preferences.";
        }

        ScoreBreakdown breakdown = matchingService.calculateScore(
                job, resume, preferences, matchingSkills, missingSkills, aiMinExp, aiMaxExp, otherRequirements
        );
        int totalScore = breakdown.total();
        boolean experienceMatch = matchingService.isExperienceMatch(job, preferences, aiMinExp, aiMaxExp);
        String recommendation = matchingService.determineRecommendation(totalScore, preferences.getMinimumMatchScore());

        JobAnalysis entity = jobAnalysisRepository.findByJobIdAndResumeId(job.getId(), resume.getId())
                .orElseGet(JobAnalysis::new);
        entity.setJob(job);
        entity.setResume(resume);
        entity.setMatchScore(totalScore);
        entity.setMatchingSkills(matchingSkills);
        entity.setMissingSkills(missingSkills);
        entity.setExperienceMatch(experienceMatch);
        entity.setRecommendation(recommendation);
        entity.setAnalysisExplanation(explanation);

        JobAnalysis saved = jobAnalysisRepository.save(entity);
        log.info("Analyzed job id={} with resume id={} -> score={} recommendation={} source={}",
                job.getId(), resume.getId(), saved.getMatchScore(), saved.getRecommendation(), analysisSource);

        return new JobAnalysisResponse(
                saved.getId(),
                job.getId(),
                resume.getId(),
                saved.getMatchScore(),
                saved.getMatchingSkills(),
                saved.getMissingSkills(),
                saved.getExperienceMatch(),
                saved.getRecommendation(),
                saved.getAnalysisExplanation(),
                analysisSource,
                breakdown,
                saved.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public JobAnalysisResponse getLatestAnalysisForJob(Long jobId) {
        JobAnalysis analysis = jobAnalysisRepository.findFirstByJobIdOrderByCreatedAtDesc(jobId)
                .orElseThrow(() -> new ResourceNotFoundException("No analysis found yet for job id: " + jobId));
        return toStoredResponse(analysis);
    }

    @Transactional(readOnly = true)
    public List<JobAnalysisResponse> listAllAnalyses() {
        return jobAnalysisRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(this::toStoredResponse)
                .toList();
    }

    private JobAnalysisResponse toStoredResponse(JobAnalysis analysis) {
        UserPreference prefs = preferenceRepository.findByUserId(getDefaultUser().getId()).orElse(null);
        ScoreBreakdown breakdown = prefs == null
                ? null
                : matchingService.calculateScore(
                analysis.getJob(),
                analysis.getResume(),
                prefs,
                analysis.getMatchingSkills(),
                analysis.getMissingSkills(),
                null,
                null,
                List.of()
        );
        return new JobAnalysisResponse(
                analysis.getId(),
                analysis.getJob().getId(),
                analysis.getResume().getId(),
                analysis.getMatchScore(),
                analysis.getMatchingSkills(),
                analysis.getMissingSkills(),
                analysis.getExperienceMatch(),
                analysis.getRecommendation(),
                analysis.getAnalysisExplanation(),
                "STORED",
                breakdown,
                analysis.getCreatedAt()
        );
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
        return resumeRepository.findFirstByUserIdAndIsOriginalTrueOrderByCreatedAtDesc(userId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No uploaded resume found. Please upload your resume in Resume Management before analyzing jobs."));
    }
}
