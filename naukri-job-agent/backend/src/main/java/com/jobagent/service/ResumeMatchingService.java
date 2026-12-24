package com.jobagent.service;

import com.jobagent.dto.ScoreBreakdown;
import com.jobagent.entity.Job;
import com.jobagent.entity.Resume;
import com.jobagent.entity.UserPreference;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Deterministic match score calculator.
 * Weights (per specification):
 * - Technical skill match: 40%
 * - Experience match:      25%
 * - Job role match:        20%
 * - Location match:        10%
 * - Other requirements:     5%
 */
@Service
public class ResumeMatchingService {

    public static final int SKILLS_WEIGHT = 40;
    public static final int EXPERIENCE_WEIGHT = 25;
    public static final int ROLE_WEIGHT = 20;
    public static final int LOCATION_WEIGHT = 10;
    public static final int OTHER_WEIGHT = 5;

    public record SkillComparison(List<String> matchingSkills, List<String> missingSkills) {
    }

    public SkillComparison compareSkillsDeterministically(
            Job job,
            Resume resume,
            UserPreference preferences) {
        Set<String> jobSkills = extractRequiredSkills(job.getJobDescription(), preferences);
        String resumeTextLower = resume.getExtractedText() == null
                ? ""
                : resume.getExtractedText().toLowerCase(Locale.ROOT);

        List<String> matching = new ArrayList<>();
        List<String> missing = new ArrayList<>();

        for (String skill : jobSkills) {
            if (containsNormalized(resumeTextLower, skill)) {
                matching.add(skill);
            } else {
                missing.add(skill);
            }
        }
        return new SkillComparison(matching, missing);
    }

    public ScoreBreakdown calculateScore(
            Job job,
            Resume resume,
            UserPreference preferences,
            List<String> matchingSkills,
            List<String> missingSkills,
            Integer aiMinExp,
            Integer aiMaxExp,
            List<String> otherRequirements) {
        int skillsScore = scoreTechnicalSkills(matchingSkills, missingSkills);
        boolean expMatch = isExperienceMatch(job, preferences, aiMinExp, aiMaxExp);
        int expScore = expMatch ? EXPERIENCE_WEIGHT : scorePartialExperience(job, preferences, aiMinExp, aiMaxExp);
        int roleScore = scoreJobRole(job, preferences);
        int locationScore = scoreLocation(job, preferences);
        int otherScore = scoreOtherRequirements(resume, otherRequirements);

        return new ScoreBreakdown(skillsScore, expScore, roleScore, locationScore, otherScore);
    }

    public boolean isExperienceMatch(Job job, UserPreference preferences, Integer aiMinExp, Integer aiMaxExp) {
        Integer reqMin = job.getExperienceMin() != null ? job.getExperienceMin() : aiMinExp;
        Integer reqMax = job.getExperienceMax() != null ? job.getExperienceMax() : aiMaxExp;
        if (reqMin == null && reqMax == null) {
            return true;
        }
        int candMin = preferences.getMinimumExperience();
        int candMax = preferences.getMaximumExperience();

        boolean minOk = reqMax == null || candMin <= reqMax;
        boolean maxOk = reqMin == null || candMax >= reqMin;
        return minOk && maxOk;
    }

    public String determineRecommendation(int matchScore, int minimumMatchScore) {
        if (matchScore >= minimumMatchScore) {
            return "SHORTLIST";
        }
        if (matchScore >= Math.max(0, minimumMatchScore - 15)) {
            return "CONSIDER";
        }
        return "SKIP";
    }

    private int scoreTechnicalSkills(List<String> matchingSkills, List<String> missingSkills) {
        int matched = matchingSkills == null ? 0 : matchingSkills.size();
        int missing = missingSkills == null ? 0 : missingSkills.size();
        int total = matched + missing;
        if (total == 0) {
            return SKILLS_WEIGHT / 2;
        }
        return (int) Math.round(((double) matched / total) * SKILLS_WEIGHT);
    }

    private int scorePartialExperience(Job job, UserPreference preferences, Integer aiMinExp, Integer aiMaxExp) {
        Integer reqMin = job.getExperienceMin() != null ? job.getExperienceMin() : aiMinExp;
        Integer reqMax = job.getExperienceMax() != null ? job.getExperienceMax() : aiMaxExp;
        int candMin = preferences.getMinimumExperience();
        int candMax = preferences.getMaximumExperience();

        int gap;
        if (reqMin != null && candMax < reqMin) {
            gap = reqMin - candMax;
        } else if (reqMax != null && candMin > reqMax) {
            gap = candMin - reqMax;
        } else {
            return EXPERIENCE_WEIGHT;
        }

        if (gap == 1) {
            return 15;
        }
        if (gap == 2) {
            return 8;
        }
        return 0;
    }

    private int scoreJobRole(Job job, UserPreference preferences) {
        String titleLower = job.getTitle() == null ? "" : job.getTitle().toLowerCase(Locale.ROOT);
        if (titleLower.isBlank() || preferences.getTargetRoles().isEmpty()) {
            return 0;
        }
        for (String role : preferences.getTargetRoles()) {
            String roleLower = role.toLowerCase(Locale.ROOT).trim();
            if (!roleLower.isEmpty() && (titleLower.contains(roleLower) || roleLower.contains(titleLower))) {
                return ROLE_WEIGHT;
            }
        }
        // Partial word overlap check
        int bestMatches = 0;
        int bestTotal = 1;
        for (String role : preferences.getTargetRoles()) {
            String[] words = role.toLowerCase(Locale.ROOT).trim().split("\\s+");
            int matches = 0;
            for (String word : words) {
                if (word.length() > 2 && titleLower.contains(word)) {
                    matches++;
                }
            }
            if ((double) matches / words.length > (double) bestMatches / bestTotal) {
                bestMatches = matches;
                bestTotal = words.length;
            }
        }
        return (int) Math.round(((double) bestMatches / bestTotal) * ROLE_WEIGHT);
    }

    private int scoreLocation(Job job, UserPreference preferences) {
        String jobLoc = job.getLocation() == null ? "" : job.getLocation().toLowerCase(Locale.ROOT).trim();
        if (jobLoc.isEmpty()) {
            return LOCATION_WEIGHT / 2;
        }
        if (jobLoc.contains("remote") || jobLoc.contains("work from home") || jobLoc.contains("wfh")) {
            boolean remotePreferred = preferences.getPreferredLocations().stream()
                    .anyMatch(loc -> loc.equalsIgnoreCase("Remote"));
            if (remotePreferred) {
                return LOCATION_WEIGHT;
            }
        }
        for (String prefLoc : preferences.getPreferredLocations()) {
            String prefLower = prefLoc.toLowerCase(Locale.ROOT).trim();
            if (!prefLower.isEmpty() && jobLoc.contains(prefLower)) {
                return LOCATION_WEIGHT;
            }
        }
        return 0;
    }

    private int scoreOtherRequirements(Resume resume, List<String> otherRequirements) {
        if (otherRequirements == null || otherRequirements.isEmpty()) {
            return OTHER_WEIGHT;
        }
        String resumeTextLower = resume.getExtractedText() == null
                ? ""
                : resume.getExtractedText().toLowerCase(Locale.ROOT);
        int matched = 0;
        for (String req : otherRequirements) {
            if (containsNormalized(resumeTextLower, req)) {
                matched++;
            }
        }
        return (int) Math.round(((double) matched / otherRequirements.size()) * OTHER_WEIGHT);
    }

    private Set<String> extractRequiredSkills(String jobDescription, UserPreference preferences) {
        Set<String> found = new LinkedHashSet<>();
        if (jobDescription == null || jobDescription.isBlank()) {
            return found;
        }
        String lowerDesc = jobDescription.toLowerCase(Locale.ROOT);
        for (String skill : preferences.getSkills()) {
            String trimmed = skill.trim();
            if (!trimmed.isEmpty() && containsNormalized(lowerDesc, trimmed)) {
                found.add(trimmed);
            }
        }
        return found;
    }

    private boolean containsNormalized(String haystackLower, String needle) {
        if (needle == null || needle.isBlank()) {
            return false;
        }
        return haystackLower.contains(needle.toLowerCase(Locale.ROOT).trim());
    }
}
