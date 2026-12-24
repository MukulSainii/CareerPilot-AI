package com.jobagent.resume;

import com.jobagent.dto.ResumeParsedData;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Deterministic section extractor for resume text.
 * Extracts only information explicitly present in the document and never fabricates missing fields.
 */
@Component
public class ResumeTextSectionParser {

    private static final Pattern EMAIL_PATTERN = Pattern.compile(
            "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}"
    );
    private static final Pattern PHONE_PATTERN = Pattern.compile(
            "(?:\\+?\\d{1,3}[\\s.-]?)?(?:\\(?\\d{3,5}\\)?[\\s.-]?)?\\d{3,5}[\\s.-]?\\d{4,5}"
    );
    private static final Pattern NON_ALPHA_HEADER = Pattern.compile("[^a-z\\s]");

    private static final Map<String, List<String>> SECTION_ALIASES = Map.of(
            "skills", List.of("skills", "technical skills", "core skills", "core competencies", "technologies", "tech stack"),
            "experience", List.of("experience", "work experience", "professional experience", "employment history"),
            "projects", List.of("projects", "key projects", "academic projects", "personal projects"),
            "education", List.of("education", "academic background", "qualifications"),
            "certifications", List.of("certifications", "certificates", "licenses and certifications", "achievements")
    );

    public ResumeParsedData parse(String extractedText) {
        if (extractedText == null || extractedText.isBlank()) {
            return new ResumeParsedData(null, null, null, List.of(), List.of(), List.of(), List.of(), List.of());
        }

        List<String> lines = extractedText.lines()
                .map(String::trim)
                .filter(line -> !line.isEmpty())
                .toList();

        String email = findFirstMatch(EMAIL_PATTERN, extractedText);
        String phone = findPhone(extractedText);
        String name = extractCandidateName(lines, email);

        Map<String, List<String>> sections = splitIntoSections(lines);
        List<String> skills = parseSkills(sections.getOrDefault("skills", List.of()));

        return new ResumeParsedData(
                name,
                email,
                phone,
                skills,
                sections.getOrDefault("experience", List.of()),
                sections.getOrDefault("projects", List.of()),
                sections.getOrDefault("education", List.of()),
                sections.getOrDefault("certifications", List.of())
        );
    }

    private String extractCandidateName(List<String> lines, String email) {
        for (int i = 0; i < Math.min(lines.size(), 5); i++) {
            String candidate = lines.get(i);
            String lower = candidate.toLowerCase(Locale.ROOT);
            if (lower.equals("resume") || lower.equals("curriculum vitae") || lower.equals("cv")) {
                continue;
            }
            if (email != null && candidate.contains(email)) {
                continue;
            }
            if (candidate.contains("@") || candidate.toLowerCase(Locale.ROOT).contains("http")) {
                continue;
            }
            if (detectSectionKey(candidate) != null) {
                continue;
            }
            long digitCount = candidate.chars().filter(Character::isDigit).count();
            if (digitCount <= 2 && candidate.length() >= 2 && candidate.length() <= 80) {
                return candidate;
            }
        }
        return null;
    }

    private String findFirstMatch(Pattern pattern, String text) {
        Matcher matcher = pattern.matcher(text);
        return matcher.find() ? matcher.group().trim() : null;
    }

    private String findPhone(String text) {
        Matcher matcher = PHONE_PATTERN.matcher(text);
        while (matcher.find()) {
            String candidate = matcher.group().trim();
            long digits = candidate.chars().filter(Character::isDigit).count();
            if (digits >= 10 && digits <= 13) {
                return candidate;
            }
        }
        return null;
    }

    private Map<String, List<String>> splitIntoSections(List<String> lines) {
        Map<String, List<String>> sections = new LinkedHashMap<>();
        String currentSection = null;

        for (String line : lines) {
            String detected = detectSectionKey(line);
            if (detected != null) {
                currentSection = detected;
                sections.computeIfAbsent(currentSection, k -> new ArrayList<>());
                continue;
            }
            if (currentSection != null) {
                sections.get(currentSection).add(line);
            }
        }
        return sections;
    }

    private String detectSectionKey(String line) {
        if (line.length() > 45) {
            return null;
        }
        String normalized = NON_ALPHA_HEADER.matcher(line.toLowerCase(Locale.ROOT))
                .replaceAll("")
                .trim()
                .replaceAll("\\s+", " ");

        for (Map.Entry<String, List<String>> entry : SECTION_ALIASES.entrySet()) {
            if (entry.getValue().contains(normalized)) {
                return entry.getKey();
            }
        }
        return null;
    }

    private List<String> parseSkills(List<String> skillLines) {
        Set<String> uniqueSkills = new LinkedHashSet<>();
        for (String line : skillLines) {
            String cleaned = line.replaceFirst("^[•\\-*\\u2022]+\\s*", "");
            int colonIdx = cleaned.indexOf(':');
            if (colonIdx > 0 && colonIdx < 30) {
                cleaned = cleaned.substring(colonIdx + 1);
            }
            for (String token : cleaned.split("[,;|/]+")) {
                String skill = token.trim();
                if (!skill.isEmpty() && skill.length() <= 60) {
                    uniqueSkills.add(skill);
                }
            }
        }
        return new ArrayList<>(uniqueSkills);
    }
}
