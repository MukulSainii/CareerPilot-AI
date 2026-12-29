package com.jobagent.service.linkedin;

import com.jobagent.dto.HiringPostAnalysisResponse.ExtractedPosition;
import com.jobagent.entity.enums.WorkMode;
import com.jobagent.util.KeywordMatcher;
import com.jobagent.util.LinkedInPostExtractionUtil;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Deterministic extractor for LinkedIn hiring posts.
 * Works reliably both as the initial fast extractor and as a safe fallback
 * when Spring AI is not configured or returns invalid output.
 * Carefully avoids confusing recruiter experience with candidate required experience.
 */
@Service
public class LinkedInPostExtractionService {

    private static final List<String> KNOWN_LOCATIONS = List.of(
            "Delhi NCR", "Bangalore", "Bengaluru", "Hyderabad", "Pune",
            "Mumbai", "Chennai", "Noida", "Gurgaon", "Gurugram",
            "Ahmedabad", "Kolkata", "Jaipur", "Indore", "Remote", "India"
    );

    private static final List<String> KNOWN_SKILLS = List.of(
            "Java", "Spring Boot", "Spring Security", "Spring Data JPA", "Spring Cloud",
            "Microservices", "Hibernate", "JPA", "REST API", "GraphQL",
            "React", "Angular", "TypeScript", "JavaScript", "HTML", "CSS",
            "MySQL", "PostgreSQL", "Oracle", "MongoDB", "Redis",
            "Kafka", "RabbitMQ", "Docker", "Kubernetes", "AWS", "Azure", "GCP",
            "Jenkins", "CI/CD", "Git", "Maven", "Gradle", "JUnit", "Mockito"
    );

    private static final List<String> KNOWN_ROLE_PHRASES = List.of(
            "Senior Java Full Stack Developer",
            "Java Full Stack Developer",
            "Full Stack Java Developer",
            "Senior Java Developer",
            "Senior Spring Boot Developer",
            "Spring Boot Developer",
            "Java Backend Developer",
            "Java Microservices Developer",
            "Java Developer",
            "Software Engineer - Java",
            "Java Engineer",
            "Backend Developer",
            "Full Stack Developer"
    );

    private static final Pattern EXPERIENCE_RANGE_PATTERN = Pattern.compile(
            "(?:exp(?:erience)?\\s*[:\\-]?\\s*)?(\\d{1,2})\\s*(?:to|-|–)\\s*(\\d{1,2})\\s*(?:\\+?\\s*)?(?:years?|yrs?)",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern EXPERIENCE_PLUS_PATTERN = Pattern.compile(
            "(?:exp(?:erience)?\\s*[:\\-]?\\s*)?(\\d{1,2})\\s*\\+\\s*(?:years?|yrs?)",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern RECRUITER_EXP_CONTEXT = Pattern.compile(
            "\\b(i have|i've|my|with over|recruiter with|in ta|in talent acquisition|in recruitment|in hr)\\b",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern COMPANY_PATTERN = Pattern.compile(
            "(?:company|organization|at)\\s*[:\\-]?\\s*([A-Z][A-Za-z0-9&.,'\\- ]{1,50}?)(?=\\s*(?:\\n|\\||,|\\.|is hiring|for|in\\s+(?:Bangalore|Bengaluru|Pune|Hyderabad|Mumbai|Chennai|Noida|Gurgaon|Delhi|Remote)|$))"
    );
    private static final Pattern SALARY_PATTERN = Pattern.compile(
            "(?:ctc|salary|package|compensation)\\s*[:\\-]?\\s*([^\\n.;]{3,50})",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern CTC_LAKH_PATTERN = Pattern.compile(
            "(?:₹|rs\\.?|inr)?\\s*(\\d{1,2}(?:\\.\\d+)?\\s*(?:[-–to]+\\s*\\d{1,2}(?:\\.\\d+)?)?\\s*(?:lpa|lakhs?|cr))",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern NUMBERED_ROLE_PATTERN = Pattern.compile(
            "(?m)^\\s*(?:\\d+[.)]|[-•*])\\s*([A-Za-z][A-Za-z0-9 /+\\-]{2,65}?(?:Developer|Engineer|Architect|Lead|Programmer|Specialist))\\b",
            Pattern.CASE_INSENSITIVE
    );

    public record DeterministicPostExtraction(
            boolean genuineHiringOpportunity,
            String summary,
            List<ExtractedPosition> positions,
            String companyName,
            String authorType,
            List<String> missingInfo
    ) {
    }

    public DeterministicPostExtraction extract(String content, String companyHint, String authorDesignation) {
        String text = content == null ? "" : content.trim();
        String lower = text.toLowerCase(Locale.ROOT);

        boolean genuine = isGenuineHiringPost(lower);
        String company = firstNonBlank(companyHint, extractCompanyName(text));
        String location = extractLocation(text);
        int[] exp = extractCandidateExperience(text);
        WorkMode workMode = extractWorkMode(lower);
        String employmentType = extractEmploymentType(lower);
        String salaryText = extractSalaryText(text);
        List<String> skills = extractSkills(text);
        List<String> titles = extractJobTitles(text);
        String authorType = detectAuthorType(lower, authorDesignation);
        String summary = LinkedInPostExtractionUtil.sanitizeSnippet(text, 280);

        List<ExtractedPosition> positions = new ArrayList<>();
        for (String title : titles) {
            positions.add(new ExtractedPosition(
                    title,
                    company,
                    location,
                    exp[0] >= 0 ? exp[0] : null,
                    exp[1] >= 0 ? exp[1] : null,
                    employmentType,
                    workMode,
                    salaryText,
                    skills,
                    summary,
                    genuine ? 0.65 : 0.35
            ));
        }

        List<String> missing = new ArrayList<>();
        if (company == null) missing.add("Company Name");
        if (location == null) missing.add("Job Location");
        if (exp[0] < 0 && exp[1] < 0) missing.add("Required Experience");
        if (salaryText == null) missing.add("Salary / CTC");
        if (LinkedInPostExtractionUtil.extractFirstPublicEmail(text) == null) missing.add("Recruiter Email");
        if (LinkedInPostExtractionUtil.extractFirstPublicPhone(text) == null) missing.add("Recruiter Phone");

        return new DeterministicPostExtraction(genuine, summary, positions, company, authorType, missing);
    }

    public DeterministicPostExtraction extractGroup(String content, String companyHint) {
        String text = content == null ? "" : content.trim();
        String firstLine = text.isEmpty() ? "LinkedIn Group" : text.split("\\R", 2)[0].trim();
        String groupName = firstLine.replaceAll("\\s*\\|\\s*LinkedIn\\s*$", "").trim();
        if (groupName.isEmpty()) {
            groupName = "LinkedIn Group";
        }
        if (groupName.length() > 255) {
            groupName = groupName.substring(0, 255);
        }
        String location = extractLocation(text);
        List<String> skills = extractSkills(text);
        String summary = LinkedInPostExtractionUtil.sanitizeSnippet(text, 280);
        String company = firstNonBlank(companyHint, groupName);

        ExtractedPosition groupEntry = new ExtractedPosition(
                groupName,
                company,
                location,
                null,
                null,
                "Community Group",
                WorkMode.UNKNOWN,
                null,
                skills,
                summary,
                0.85
        );
        return new DeterministicPostExtraction(true, summary, List.of(groupEntry), company, "GROUP", List.of());
    }

    public boolean isGenuineHiringPost(String lowerText) {
        if (lowerText == null || lowerText.isBlank()) {
            return false;
        }
        // Reject obvious job-seeker posts
        if (lowerText.contains("#opentowork") || lowerText.contains("open to work")
                || lowerText.contains("looking for a job change") || lowerText.contains("actively looking for opportunities")
                || lowerText.contains("seeking a role")) {
            return false;
        }
        String[] hiringSignals = {
                "hiring", "we are hiring", "we're hiring", "opening", "openings",
                "urgent requirement", "immediate joiner", "share your resume",
                "send your cv", "drop your cv", "apply now", "recruitment",
                "job opportunity", "looking for a", "looking for experienced", "walk-in"
        };
        for (String signal : hiringSignals) {
            if (lowerText.contains(signal)) {
                return true;
            }
        }
        return false;
    }

    public List<String> extractJobTitles(String text) {
        Set<String> found = new LinkedHashSet<>();

        // Check bulleted/numbered role lists first (multi-position posts)
        Matcher listMatcher = NUMBERED_ROLE_PATTERN.matcher(text);
        while (listMatcher.find()) {
            String candidate = listMatcher.group(1).trim().replaceAll("\\s+", " ");
            if (candidate.length() >= 4 && candidate.length() <= 80) {
                found.add(candidate);
            }
        }

        String lower = text.toLowerCase(Locale.ROOT);
        for (String phrase : KNOWN_ROLE_PHRASES) {
            String pLower = phrase.toLowerCase(Locale.ROOT);
            if (lower.contains(pLower)) {
                boolean alreadySubsumed = found.stream()
                        .anyMatch(existing -> existing.toLowerCase(Locale.ROOT).contains(pLower));
                if (!alreadySubsumed) {
                    found.add(phrase);
                }
            }
        }

        if (found.isEmpty()) {
            if (KeywordMatcher.containsKeyword(text, "Java") && KeywordMatcher.containsKeyword(text, "Spring Boot")) {
                found.add("Java / Spring Boot Developer");
            } else if (KeywordMatcher.containsKeyword(text, "Java")) {
                found.add("Java Developer");
            } else {
                found.add("Software Developer (From Post)");
            }
        }
        return new ArrayList<>(found);
    }

    /**
     * Extracts candidate required experience range [min, max] (-1 if unavailable).
     * Skips lines talking about the recruiter's/author's own experience.
     */
    public int[] extractCandidateExperience(String text) {
        String[] lines = text.split("\\R");
        for (String line : lines) {
            String lineLower = line.toLowerCase(Locale.ROOT);
            if (RECRUITER_EXP_CONTEXT.matcher(lineLower).find()
                    && !lineLower.contains("looking for") && !lineLower.contains("required")
                    && !lineLower.contains("candidate")) {
                continue;
            }
            Matcher range = EXPERIENCE_RANGE_PATTERN.matcher(line);
            if (range.find()) {
                int min = Integer.parseInt(range.group(1));
                int max = Integer.parseInt(range.group(2));
                if (min >= 0 && max >= min && max <= 30) {
                    return new int[]{min, max};
                }
            }
            Matcher plus = EXPERIENCE_PLUS_PATTERN.matcher(line);
            if (plus.find()) {
                int min = Integer.parseInt(plus.group(1));
                if (min >= 0 && min <= 30) {
                    return new int[]{min, -1};
                }
            }
        }
        return new int[]{-1, -1};
    }

    public String extractLocation(String text) {
        Set<String> matched = new LinkedHashSet<>();
        String lower = text.toLowerCase(Locale.ROOT);
        for (String loc : KNOWN_LOCATIONS) {
            if (lower.contains(loc.toLowerCase(Locale.ROOT))) {
                String canonical = loc.equalsIgnoreCase("Bengaluru") ? "Bangalore"
                        : loc.equalsIgnoreCase("Gurugram") ? "Gurgaon" : loc;
                matched.add(canonical);
            }
        }
        if (matched.isEmpty()) {
            return null;
        }
        // Drop generic "India" if specific cities were found
        if (matched.size() > 1) {
            matched.remove("India");
        }
        return String.join(", ", matched);
    }

    public String extractCompanyName(String text) {
        Matcher m = COMPANY_PATTERN.matcher(text);
        if (m.find()) {
            String candidate = m.group(1).trim();
            String lower = candidate.toLowerCase(Locale.ROOT);
            if (candidate.length() >= 2 && candidate.length() <= 60
                    && !lower.equals("our") && !lower.equals("a leading") && !lower.equals("the")
                    && !lower.startsWith("least")) {
                return candidate;
            }
        }
        return null;
    }

    public WorkMode extractWorkMode(String lowerText) {
        if (lowerText.contains("hybrid")) return WorkMode.HYBRID;
        if (lowerText.contains("remote") || lowerText.contains("work from home") || lowerText.contains("wfh")) {
            return WorkMode.REMOTE;
        }
        if (lowerText.contains("on-site") || lowerText.contains("onsite")
                || lowerText.contains("work from office") || lowerText.contains("wfo")) {
            return WorkMode.ON_SITE;
        }
        return WorkMode.UNKNOWN;
    }

    public String extractEmploymentType(String lowerText) {
        if (lowerText.contains("contract") || lowerText.contains("c2h") || lowerText.contains("contract-to-hire")) {
            return "Contract";
        }
        if (lowerText.contains("internship") || lowerText.contains("intern")) {
            return "Internship";
        }
        if (lowerText.contains("part-time") || lowerText.contains("part time")) {
            return "Part-time";
        }
        if (lowerText.contains("full-time") || lowerText.contains("full time") || lowerText.contains("permanent")) {
            return "Full-time";
        }
        return null;
    }

    public String extractSalaryText(String text) {
        Matcher m = SALARY_PATTERN.matcher(text);
        if (m.find()) {
            String val = m.group(1).trim();
            if (!val.isBlank()) {
                return val.length() > 100 ? val.substring(0, 100) : val;
            }
        }
        Matcher ctc = CTC_LAKH_PATTERN.matcher(text);
        if (ctc.find()) {
            return ctc.group(1).trim();
        }
        return null;
    }

    public List<String> extractSkills(String text) {
        Set<String> found = new LinkedHashSet<>();
        for (String skill : KNOWN_SKILLS) {
            if (KeywordMatcher.containsKeyword(text, skill)) {
                found.add(skill);
            }
        }
        return new ArrayList<>(found);
    }

    public String detectAuthorType(String lowerText, String designation) {
        String combined = ((designation == null ? "" : designation) + " " + lowerText).toLowerCase(Locale.ROOT);
        if (combined.contains("recruiter") || combined.contains("talent acquisition")
                || combined.contains("hr ") || combined.contains("staffing") || combined.contains("ta lead")) {
            return "RECRUITER";
        }
        if (combined.contains("hiring manager") || combined.contains("engineering manager")
                || combined.contains("tech lead") || combined.contains("vp of engineering") || combined.contains("cto")) {
            return "HIRING_MANAGER";
        }
        return "UNKNOWN";
    }

    private String firstNonBlank(String primary, String fallback) {
        if (primary != null && !primary.isBlank()) return primary.trim();
        return (fallback != null && !fallback.isBlank()) ? fallback.trim() : null;
    }
}
