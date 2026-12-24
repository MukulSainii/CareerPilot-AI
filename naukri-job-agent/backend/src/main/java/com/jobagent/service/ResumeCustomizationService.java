package com.jobagent.service;

import com.jobagent.ai.AiAnalysisGateway;
import com.jobagent.dto.JobAnalysisResponse;
import com.jobagent.dto.ResumeCustomizationResponse;
import com.jobagent.dto.ResumeCustomizeRequest;
import com.jobagent.dto.ResumeParsedData;
import com.jobagent.dto.ResumeResponse;
import com.jobagent.entity.Job;
import com.jobagent.entity.JobAnalysis;
import com.jobagent.entity.Resume;
import com.jobagent.entity.User;
import com.jobagent.entity.UserPreference;
import com.jobagent.entity.enums.ResumeType;
import com.jobagent.exception.AiProcessingException;
import com.jobagent.exception.ResourceNotFoundException;
import com.jobagent.repository.JobAnalysisRepository;
import com.jobagent.repository.JobRepository;
import com.jobagent.repository.ResumeRepository;
import com.jobagent.repository.UserPreferenceRepository;
import com.jobagent.repository.UserRepository;
import com.jobagent.resume.ResumeGenerator;
import com.jobagent.resume.ResumeTextSectionParser;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class ResumeCustomizationService {

    private static final Logger log = LoggerFactory.getLogger(ResumeCustomizationService.class);
    private static final String DEFAULT_USER_EMAIL = "candidate@local.jobagent";
    private static final String SOURCE_SPRING_AI = "SPRING_AI";
    private static final String SOURCE_DETERMINISTIC = "DETERMINISTIC_ATS";

    private final ResumeRepository resumeRepository;
    private final JobRepository jobRepository;
    private final JobAnalysisRepository jobAnalysisRepository;
    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final JobAnalysisService jobAnalysisService;
    private final AiAnalysisGateway aiAnalysisGateway;
    private final ResumeTextSectionParser sectionParser;
    private final ResumeGenerator resumeGenerator;
    private final Path generatedResumesDir;

    public ResumeCustomizationService(
            ResumeRepository resumeRepository,
            JobRepository jobRepository,
            JobAnalysisRepository jobAnalysisRepository,
            UserRepository userRepository,
            UserPreferenceRepository preferenceRepository,
            JobAnalysisService jobAnalysisService,
            AiAnalysisGateway aiAnalysisGateway,
            ResumeTextSectionParser sectionParser,
            ResumeGenerator resumeGenerator,
            @Value("${app.storage.generated-resumes-dir:../documents/generated-resumes}") String generatedResumesDir) {
        this.resumeRepository = resumeRepository;
        this.jobRepository = jobRepository;
        this.jobAnalysisRepository = jobAnalysisRepository;
        this.userRepository = userRepository;
        this.preferenceRepository = preferenceRepository;
        this.jobAnalysisService = jobAnalysisService;
        this.aiAnalysisGateway = aiAnalysisGateway;
        this.sectionParser = sectionParser;
        this.resumeGenerator = resumeGenerator;
        this.generatedResumesDir = Paths.get(generatedResumesDir).toAbsolutePath().normalize();
    }

    @Transactional
    public ResumeCustomizationResponse customizeResume(Long resumeId, ResumeCustomizeRequest request) {
        Resume originalResume = resumeRepository.findById(resumeId)
                .orElseThrow(() -> new ResourceNotFoundException("Resume not found with id: " + resumeId));
        if (!Boolean.TRUE.equals(originalResume.getIsOriginal())) {
            throw new IllegalArgumentException("Please select an original resume as the source for customization.");
        }

        Job job = jobRepository.findById(request.jobId())
                .orElseThrow(() -> new ResourceNotFoundException("Job not found with id: " + request.jobId()));

        User user = getDefaultUser();
        UserPreference preferences = preferenceRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "User preferences not found. Verify Flyway migration V3 has been applied."));

        int minimumMatchScore = preferences.getMinimumMatchScore();
        JobAnalysis analysis = resolveOrRunAnalysis(job, originalResume);
        if (analysis.getMatchScore() < minimumMatchScore) {
            throw new IllegalArgumentException(
                    "Job match score (" + analysis.getMatchScore() + "%) is below the configured minimum threshold ("
                            + minimumMatchScore + "%). Resume customization is only generated for suitable jobs."
            );
        }

        ResumeType outputFormat = request.outputFormat() != null ? request.outputFormat() : ResumeType.PDF;
        List<String> matchedSkills = analysis.getMatchingSkills();

        String source;
        String customizedText;
        if (aiAnalysisGateway.isAvailable()) {
            try {
                customizedText = aiAnalysisGateway.customizeResume(job, originalResume, matchedSkills);
                source = SOURCE_SPRING_AI;
            } catch (AiProcessingException | UnsupportedOperationException ex) {
                log.warn("AI customization unavailable for resume id={} job id={}; using deterministic ATS tailoring: {}",
                        resumeId, job.getId(), ex.getMessage());
                customizedText = buildDeterministicAtsResume(originalResume, job, matchedSkills);
                source = SOURCE_DETERMINISTIC;
            }
        } else {
            customizedText = buildDeterministicAtsResume(originalResume, job, matchedSkills);
            source = SOURCE_DETERMINISTIC;
        }

        String extension = outputFormat == ResumeType.DOCX ? ".docx" : ".pdf";
        String displayFileName = buildDisplayFileName(job, extension);
        String storedFileName = UUID.randomUUID() + "_" + displayFileName;
        Path outputPath = generatedResumesDir.resolve(storedFileName).normalize();
        if (!outputPath.startsWith(generatedResumesDir)) {
            throw new IllegalStateException("Invalid output path for generated resume.");
        }

        resumeGenerator.generate(customizedText, outputFormat, outputPath);

        int nextVersion = computeNextVersionNumber(user.getId());
        Resume customizedEntity = new Resume();
        customizedEntity.setUser(user);
        customizedEntity.setOriginalFileName(displayFileName);
        customizedEntity.setStoredFilePath(outputPath.toString());
        customizedEntity.setExtractedText(customizedText);
        customizedEntity.setResumeType(outputFormat);
        customizedEntity.setIsOriginal(false);
        customizedEntity.setVersionNumber(nextVersion);

        Resume savedCustomized = resumeRepository.save(customizedEntity);
        log.info("Generated customized resume id={} (source={}, format={}, score={}) for job id={} without modifying original id={}",
                savedCustomized.getId(), source, outputFormat, analysis.getMatchScore(), job.getId(), originalResume.getId());

        String summary = buildComparisonSummary(job, analysis.getMatchScore(), matchedSkills, outputFormat, source);

        return new ResumeCustomizationResponse(
                toResponse(originalResume),
                toResponse(savedCustomized),
                job.getId(),
                job.getTitle(),
                job.getCompanyName(),
                analysis.getMatchScore(),
                matchedSkills,
                source,
                summary
        );
    }

    /**
     * Produces a factual, ATS-ordered resume using ONLY content explicitly present in the original resume.
     * Job-matched skills are prioritized first; no missing skills, roles, or certifications are invented.
     */
    String buildDeterministicAtsResume(Resume originalResume, Job job, List<String> matchedSkills) {
        ResumeParsedData parsed = sectionParser.parse(originalResume.getExtractedText());
        StringBuilder sb = new StringBuilder();

        if (parsed.name() != null && !parsed.name().isBlank()) {
            sb.append(parsed.name()).append('\n');
        }
        List<String> contact = new ArrayList<>();
        if (parsed.email() != null && !parsed.email().isBlank()) {
            contact.add(parsed.email());
        }
        if (parsed.phone() != null && !parsed.phone().isBlank()) {
            contact.add(parsed.phone());
        }
        if (!contact.isEmpty()) {
            sb.append(String.join(" | ", contact)).append('\n');
        }
        sb.append('\n');

        // Reorder existing factual skills so matched job skills appear first
        List<String> reorderedSkills = reorderSkillsFactual(parsed.technicalSkills(), matchedSkills);
        if (!reorderedSkills.isEmpty()) {
            sb.append("TECHNICAL SKILLS\n");
            sb.append(String.join(", ", reorderedSkills)).append("\n\n");
        }

        appendSection(sb, "PROFESSIONAL EXPERIENCE", parsed.experience());
        appendSection(sb, "PROJECTS", parsed.projects());
        appendSection(sb, "EDUCATION", parsed.education());
        appendSection(sb, "CERTIFICATIONS", parsed.certifications());

        // Fallback if original resume lacked standard section headings so no factual content is lost
        if (reorderedSkills.isEmpty()
                && parsed.experience().isEmpty()
                && parsed.projects().isEmpty()
                && parsed.education().isEmpty()
                && parsed.certifications().isEmpty()
                && originalResume.getExtractedText() != null
                && !originalResume.getExtractedText().isBlank()) {
            sb.append("RESUME DETAILS\n");
            sb.append(originalResume.getExtractedText().trim()).append('\n');
        }

        return sb.toString().trim();
    }

    private List<String> reorderSkillsFactual(List<String> originalSkills, List<String> matchedSkills) {
        if (originalSkills == null || originalSkills.isEmpty()) {
            return List.of();
        }
        Set<String> matchedLower = new LinkedHashSet<>();
        if (matchedSkills != null) {
            for (String skill : matchedSkills) {
                matchedLower.add(skill.trim().toLowerCase(Locale.ROOT));
            }
        }

        List<String> prioritized = new ArrayList<>();
        List<String> remaining = new ArrayList<>();
        for (String skill : originalSkills) {
            if (matchedLower.contains(skill.trim().toLowerCase(Locale.ROOT))) {
                prioritized.add(skill);
            } else {
                remaining.add(skill);
            }
        }
        prioritized.addAll(remaining);
        return prioritized;
    }

    private void appendSection(StringBuilder sb, String heading, List<String> lines) {
        if (lines == null || lines.isEmpty()) {
            return;
        }
        sb.append(heading).append('\n');
        for (String line : lines) {
            sb.append(line).append('\n');
        }
        sb.append('\n');
    }

    private JobAnalysis resolveOrRunAnalysis(Job job, Resume originalResume) {
        return jobAnalysisRepository.findByJobIdAndResumeId(job.getId(), originalResume.getId())
                .orElseGet(() -> {
                    JobAnalysisResponse response = jobAnalysisService.analyzeJob(job.getId(), originalResume.getId());
                    return jobAnalysisRepository.findById(response.id())
                            .orElseThrow(() -> new ResourceNotFoundException("Job analysis could not be loaded."));
                });
    }

    private String buildDisplayFileName(Job job, String extension) {
        String companySlug = slugify(job.getCompanyName());
        String roleSlug = slugify(job.getTitle());
        String prefix = companySlug + "_" + roleSlug;
        if (prefix.length() > 60) {
            prefix = prefix.substring(0, 60);
        }
        return "resume_" + prefix + extension;
    }

    private String buildComparisonSummary(
            Job job,
            int matchScore,
            List<String> matchedSkills,
            ResumeType format,
            String source) {
        return "Generated ATS-ready " + format + " resume for " + job.getTitle() + " at " + job.getCompanyName()
                + " (Match Score: " + matchScore + "%, Source: " + source + "). "
                + "Prioritized " + matchedSkills.size() + " matching factual skill(s) without modifying the original resume "
                + "or adding fabricated qualifications.";
    }

    private String slugify(String input) {
        if (input == null || input.isBlank()) {
            return "job";
        }
        return input.trim().toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "_")
                .replaceAll("(^_|_$)", "");
    }

    private int computeNextVersionNumber(Long userId) {
        return resumeRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .mapToInt(r -> r.getVersionNumber() == null ? 0 : r.getVersionNumber())
                .max()
                .orElse(0) + 1;
    }

    private User getDefaultUser() {
        return userRepository.findByEmail(DEFAULT_USER_EMAIL)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Default user not found. Verify Flyway migration V3 has been applied."));
    }

    private ResumeResponse toResponse(Resume resume) {
        return new ResumeResponse(
                resume.getId(),
                resume.getOriginalFileName(),
                resume.getResumeType(),
                resume.getIsOriginal(),
                resume.getVersionNumber(),
                resume.getExtractedText(),
                sectionParser.parse(resume.getExtractedText()),
                resume.getCreatedAt()
        );
    }
}
