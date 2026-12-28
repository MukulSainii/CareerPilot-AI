package com.jobagent.util;

import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;
import java.util.regex.Pattern;

/**
 * Case-insensitive whole-word keyword matcher used to filter job listings
 * without false positives (for example, "java" matches "Java", "Java 17",
 * "Core Java", and "Java/J2EE", but does NOT match "JavaScript").
 */
public final class KeywordMatcher {

    public static final String DEFAULT_REQUIRED_KEYWORD = "java";

    private static final ConcurrentMap<String, Pattern> PATTERN_CACHE = new ConcurrentHashMap<>();

    private KeywordMatcher() {
    }

    public static boolean containsKeyword(String text, String keyword) {
        if (text == null || text.isBlank() || keyword == null || keyword.isBlank()) {
            return false;
        }
        String normalized = keyword.trim().toLowerCase();
        Pattern pattern = PATTERN_CACHE.computeIfAbsent(
                normalized,
                k -> Pattern.compile("(?i)(?<![a-z])" + Pattern.quote(k) + "(?![a-z])")
        );
        return pattern.matcher(text).find();
    }

    public static boolean matchesKeywordInDescriptionOrSkills(
            String description,
            List<String> skills,
            String keyword) {
        if (keyword == null || keyword.isBlank()) {
            return true;
        }
        if (containsKeyword(description, keyword)) {
            return true;
        }
        if (skills == null || skills.isEmpty()) {
            return false;
        }
        for (String skill : skills) {
            if (containsKeyword(skill, keyword)) {
                return true;
            }
        }
        return false;
    }
}
