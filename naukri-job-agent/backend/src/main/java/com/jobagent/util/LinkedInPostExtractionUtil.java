package com.jobagent.util;

import com.jobagent.entity.enums.LinkedInContentType;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Deterministic utilities for URL normalization, SHA-256 hashing, title normalization,
 * LinkedIn post ID extraction, and safe contact validation.
 */
public final class LinkedInPostExtractionUtil {

    private static final Pattern LINKEDIN_ACTIVITY_ID = Pattern.compile("activity[-:](\\d{10,25})");
    private static final Pattern LINKEDIN_UGC_ID = Pattern.compile("ugcPost[-:](\\d{10,25})");
    private static final Pattern LINKEDIN_SHARE_ID = Pattern.compile("share[-:](\\d{10,25})");
    private static final Pattern LINKEDIN_JOB_ID = Pattern.compile("/jobs/view/(\\d{6,20})");
    private static final Pattern LINKEDIN_GROUP_ID = Pattern.compile("/groups/(\\d{4,20})");

    private static final Pattern EMAIL_PATTERN = Pattern.compile(
            "\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,10}\\b"
    );
    private static final Pattern PHONE_CANDIDATE_PATTERN = Pattern.compile(
            "(?:\\+\\d{1,3}[\\s.-]?)?(?:\\(?\\d{3,5}\\)?[\\s.-]?)?\\d{3,5}[\\s.-]?\\d{4,5}"
    );
    private static final Pattern STRICT_EMAIL_PATTERN = Pattern.compile(
            "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,10}$"
    );
    private static final Pattern DOUBLED_EMAIL_PATTERN = Pattern.compile(
            "\\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,10})\\1\\b",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern MORE_RELEVANT_HEADING = Pattern.compile("^#{1,3}\\s*more relevant posts\\s*$", Pattern.CASE_INSENSITIVE);
    private static final Pattern SIGN_IN_COMMENT_BAR = Pattern.compile("^to view or add a comment,\\s*sign in\\s*$", Pattern.CASE_INSENSITIVE);
    private static final Pattern REPORT_THIS_POST = Pattern.compile("^[+*\\s]*report this post\\s*$", Pattern.CASE_INSENSITIVE);
    private static final Pattern ENGAGEMENT_BAR = Pattern.compile("^like\\s+comment\\b.*$", Pattern.CASE_INSENSITIVE);
    private static final Pattern BOILERPLATE_CHROME = Pattern.compile(
            "^(agree\\s*&\\s*join linkedin|by clicking continue to join or sign in.*|view profile for .*|#cfbr)\\s*$",
            Pattern.CASE_INSENSITIVE
    );

    private LinkedInPostExtractionUtil() {
    }

    public static String sha256(String input) {
        if (input == null) {
            return null;
        }
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm not available", ex);
        }
    }

    public static String normalizeUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            return null;
        }
        String trimmed = rawUrl.trim();
        try {
            URI uri = URI.create(trimmed);
            String scheme = uri.getScheme();
            if (scheme == null || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))) {
                return null;
            }
            if (uri.getHost() == null || uri.getHost().isBlank()) {
                return null;
            }
            // Strip tracking query params / fragments for canonical duplicate detection
            String host = uri.getHost().toLowerCase(Locale.ROOT);
            String path = uri.getPath() == null ? "" : uri.getPath().replaceAll("/+$", "");
            return scheme.toLowerCase(Locale.ROOT) + "://" + host + path;
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    public static String normalizeContent(String content) {
        if (content == null) {
            return "";
        }
        return content.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();
    }

    public static String normalizeJobTitle(String title) {
        if (title == null || title.isBlank()) {
            return "unknown role";
        }
        String normalized = title.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9+#.\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();
        return normalized.length() > 255 ? normalized.substring(0, 255) : normalized;
    }

    public static String extractSourcePostId(String explicitId, String url) {
        if (explicitId != null && !explicitId.isBlank()) {
            return explicitId.trim();
        }
        if (url == null || url.isBlank()) {
            return null;
        }
        for (Pattern pattern : new Pattern[]{LINKEDIN_ACTIVITY_ID, LINKEDIN_UGC_ID, LINKEDIN_SHARE_ID, LINKEDIN_JOB_ID, LINKEDIN_GROUP_ID}) {
            Matcher matcher = pattern.matcher(url);
            if (matcher.find()) {
                return matcher.group(1);
            }
        }
        return null;
    }

    /**
     * Classifies a LinkedIn result URL into JOBS, POSTS, or GROUPS.
     * Never returns ALL — callers use ALL only as a query filter.
     */
    public static LinkedInContentType classifyContentType(String url, String content) {
        if (url != null && !url.isBlank()) {
            String lower = url.toLowerCase(Locale.ROOT);
            if (lower.contains("linkedin.com/groups/")) {
                return LinkedInContentType.GROUPS;
            }
            if (lower.contains("linkedin.com/jobs/")) {
                return LinkedInContentType.JOBS;
            }
            if (lower.contains("linkedin.com/posts/")
                    || lower.contains("linkedin.com/feed/update/")
                    || lower.contains("linkedin.com/pulse/")) {
                return LinkedInContentType.POSTS;
            }
        }
        if (content != null && !content.isBlank()) {
            String lower = content.toLowerCase(Locale.ROOT);
            if (lower.contains("linkedin group") || (lower.contains("members") && lower.contains("join group"))) {
                return LinkedInContentType.GROUPS;
            }
        }
        return LinkedInContentType.POSTS;
    }

    /**
     * Decodes the exact UTC publication date embedded in LinkedIn 64-bit Snowflake IDs
     * (activity-, ugcPost-, share-). Returns null for non-Snowflake IDs (e.g., job/group IDs).
     */
    public static LocalDate extractPostedDateFromLinkedInUrl(String sourcePostId, String url) {
        String id = null;
        if (url != null && !url.isBlank()) {
            for (Pattern pattern : new Pattern[]{LINKEDIN_ACTIVITY_ID, LINKEDIN_UGC_ID, LINKEDIN_SHARE_ID}) {
                Matcher matcher = pattern.matcher(url);
                if (matcher.find()) {
                    id = matcher.group(1);
                    break;
                }
            }
        }
        if (id == null && sourcePostId != null && sourcePostId.matches("\\d{17,22}")) {
            id = sourcePostId.trim();
        }
        if (id == null) {
            return null;
        }
        try {
            long snowflake = Long.parseUnsignedLong(id);
            long epochMs = snowflake >>> 22;
            LocalDate date = Instant.ofEpochMilli(epochMs).atZone(ZoneOffset.UTC).toLocalDate();
            int year = date.getYear();
            int maxYear = LocalDate.now(ZoneOffset.UTC).getYear() + 1;
            if (year >= 2010 && year <= maxYear) {
                return date;
            }
            return null;
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    public static boolean isValidEmail(String email) {
        if (email == null || email.isBlank()) {
            return false;
        }
        String trimmed = email.trim();
        if (trimmed.length() > 254 || trimmed.contains("..")) {
            return false;
        }
        return STRICT_EMAIL_PATTERN.matcher(trimmed).matches();
    }

    public static String extractFirstPublicEmail(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        String deduped = deduplicateRepeatedEmails(text);
        Matcher matcher = EMAIL_PATTERN.matcher(deduped);
        while (matcher.find()) {
            String candidate = matcher.group().trim();
            // Strip trailing punctuation if captured
            while (candidate.endsWith(".") || candidate.endsWith(",") || candidate.endsWith(";")) {
                candidate = candidate.substring(0, candidate.length() - 1);
            }
            if (isValidEmail(candidate)) {
                return candidate.toLowerCase(Locale.ROOT);
            }
        }
        return null;
    }

    /**
     * Fixes doubled email artifacts produced when LinkedIn/Tavily flatten mailto anchor text
     * (e.g., "hr@company.comhr@company.com" -> "hr@company.com").
     */
    public static String deduplicateRepeatedEmails(String text) {
        if (text == null || text.isBlank()) {
            return text;
        }
        return DOUBLED_EMAIL_PATTERN.matcher(text).replaceAll("$1");
    }

    /**
     * Strips LinkedIn page chrome, comment sections, and trailing "More Relevant Posts"
     * belonging to OTHER recruiters so only the primary post body is kept for display,
     * contact extraction, and AI analysis.
     */
    public static String cleanPrimaryPostContent(String rawContent) {
        if (rawContent == null || rawContent.isBlank()) {
            return rawContent;
        }
        String normalized = deduplicateRepeatedEmails(rawContent.replace("\r\n", "\n").replace("\r", "\n"));
        // Fast path: if no known LinkedIn noise markers appear, return normalized text untouched
        String lower = normalized.toLowerCase(Locale.ROOT);
        if (!lower.contains("more relevant posts")
                && !lower.contains("to view or add a comment, sign in")
                && !lower.contains("report this post")
                && !lower.contains("agree & join linkedin")
                && !lower.contains("#cfbr")) {
            return normalized.trim();
        }

        String[] lines = normalized.split("\n", -1);
        StringBuilder out = new StringBuilder();
        boolean bodyStarted = false;
        int bodyChars = 0;

        for (int i = 0; i < lines.length; i++) {
            String line = lines[i];
            String trimmed = line.trim();

            if (trimmed.isEmpty()) {
                if (out.length() > 0 && out.charAt(out.length() - 1) != '\n') {
                    out.append('\n');
                } else if (bodyStarted && !out.toString().endsWith("\n\n")) {
                    out.append('\n');
                }
                continue;
            }

            // Skip LinkedIn header/footer chrome
            if (BOILERPLATE_CHROME.matcher(trimmed).matches()) {
                if (bodyStarted && trimmed.equalsIgnoreCase("#cfbr")) {
                    break;
                }
                continue;
            }

            // Stop when trailing comments / engagement / other recruiters' posts begin
            if (bodyStarted && (SIGN_IN_COMMENT_BAR.matcher(trimmed).matches()
                    || MORE_RELEVANT_HEADING.matcher(trimmed).matches()
                    || REPORT_THIS_POST.matcher(trimmed).matches()
                    || ENGAGEMENT_BAR.matcher(trimmed).matches())) {
                break;
            }

            // Handle inline trailing "To view or add a comment, sign in" on the same line as text
            if (bodyStarted) {
                int inlineIdx = trimmed.toLowerCase(Locale.ROOT).indexOf("to view or add a comment, sign in");
                if (inlineIdx > 0) {
                    String before = trimmed.substring(0, inlineIdx).replace("[...]", "").trim();
                    if (!before.isEmpty()) {
                        out.append(before).append('\n');
                    }
                    break;
                }
            }

            // Skip leading heading/chrome lines before the actual post body begins
            if (!bodyStarted && (MORE_RELEVANT_HEADING.matcher(trimmed).matches()
                    || SIGN_IN_COMMENT_BAR.matcher(trimmed).matches()
                    || REPORT_THIS_POST.matcher(trimmed).matches()
                    || ENGAGEMENT_BAR.matcher(trimmed).matches())) {
                continue;
            }

            // First line (page title) or markdown heading (# Topic / # Author's Post) is header, not body
            boolean isHeaderLine = (i == 0 && trimmed.contains("|"))
                    || (trimmed.startsWith("# ") && bodyChars == 0);

            out.append(trimmed).append('\n');
            if (!isHeaderLine) {
                bodyChars += trimmed.length();
                if (bodyChars >= 40) {
                    bodyStarted = true;
                }
            }
        }

        String result = out.toString().replaceAll("\\n{3,}", "\n\n").trim();
        return result.isEmpty() ? normalized.trim() : result;
    }

    public static boolean isValidPhone(String phone) {
        if (phone == null || phone.isBlank()) {
            return false;
        }
        String trimmed = phone.trim();
        if (trimmed.length() > 25) {
            return false;
        }
        String digits = trimmed.replaceAll("\\D", "");
        // Accept valid international/India phone numbers: 10 to 15 digits
        // Reject obvious salary/year ranges like "20242025" or short numbers
        if (digits.length() < 10 || digits.length() > 15) {
            return false;
        }
        // Reject repeated single digit (e.g., 0000000000, 9999999999)
        if (digits.chars().distinct().count() <= 1) {
            return false;
        }
        return true;
    }

    public static String extractFirstPublicPhone(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        Matcher matcher = PHONE_CANDIDATE_PATTERN.matcher(text);
        while (matcher.find()) {
            String candidate = matcher.group().trim();
            // Skip LinkedIn post IDs or long unbroken numeric IDs inside URLs
            int start = matcher.start();
            if (start > 0) {
                char prev = text.charAt(start - 1);
                if (Character.isLetterOrDigit(prev) || prev == '-' || prev == '/' || prev == ':') {
                    // Allow "+91" preceded by whitespace/start
                    if (!(candidate.startsWith("+") && (prev == ' ' || prev == '\n' || prev == '\t' || prev == ':'))) {
                        continue;
                    }
                }
            }
            String digits = candidate.replaceAll("\\D", "");
            // For India/standard recruiting posts, accept +91 XXXXX XXXXX, 10-digit mobile starting 6-9, or general 10-13 digits with +
            boolean indiaMobile = digits.length() == 10 && "6789".indexOf(digits.charAt(0)) >= 0;
            boolean indiaCountryMobile = digits.length() == 12 && digits.startsWith("91") && "6789".indexOf(digits.charAt(2)) >= 0;
            boolean intlPhone = candidate.startsWith("+") && digits.length() >= 10 && digits.length() <= 15;
            if ((indiaMobile || indiaCountryMobile || intlPhone) && isValidPhone(candidate)) {
                return candidate;
            }
        }
        return null;
    }

    public static boolean isValidLinkedInProfileUrl(String url) {
        String normalized = normalizeUrl(url);
        if (normalized == null) {
            return false;
        }
        String lower = normalized.toLowerCase(Locale.ROOT);
        return lower.contains("linkedin.com/in/") || lower.contains("linkedin.com/company/");
    }

    public static String sanitizeSnippet(String content, int maxChars) {
        if (content == null || content.isBlank()) {
            return "";
        }
        String single = content.replaceAll("\\s+", " ").trim();
        if (single.length() <= maxChars) {
            return single;
        }
        return single.substring(0, maxChars - 3).trim() + "...";
    }
}
