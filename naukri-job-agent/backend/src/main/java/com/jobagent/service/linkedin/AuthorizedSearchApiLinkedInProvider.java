package com.jobagent.service.linkedin;

import com.jobagent.dto.LinkedInSearchFilter;
import com.jobagent.dto.SourceCapabilitiesResponse;
import com.jobagent.entity.enums.DatePostedFilter;
import com.jobagent.entity.enums.LinkedInContentType;
import com.jobagent.util.LinkedInPostExtractionUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.BooleanSupplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Permitted public-index LinkedIn hiring post search provider using authorized search APIs:
 * - Google Programmable Search JSON API (google_cse)
 * - SerpAPI Google Search (serpapi)
 * - Tavily Search API (tavily)
 *
 * Strictly complies with access rules:
 * - Queries ONLY public search-engine indexed LinkedIn posts (site:linkedin.com/posts)
 * - Never accesses LinkedIn directly with cookies, logins, or anti-bot bypass
 * - Implements retry with exponential backoff and explicit HTTP 429 rate-limit handling
 * - Declares exact supported/unsupported filter capabilities honestly
 */
@Component
public class AuthorizedSearchApiLinkedInProvider implements LinkedInPostSearchProvider {

    private static final Logger log = LoggerFactory.getLogger(AuthorizedSearchApiLinkedInProvider.class);
    private static final int MAX_RETRIES = 2;
    private static final Pattern LINKEDIN_TITLE_AUTHOR_PATTERN = Pattern.compile("^([^|–-]+?)(?:\\s+on\\s+LinkedIn|\\s*[|–-])");
    private static final Pattern RELATIVE_DATE_PATTERN = Pattern.compile("(\\d+)\\s+(hour|hr|day|week|month)s?\\s+ago", Pattern.CASE_INSENSITIVE);

    private final String configuredProvider;
    private final String googleApiKey;
    private final String googleCx;
    private final String serpApiKey;
    private final String tavilyApiKey;
    private final int timeoutMs;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public AuthorizedSearchApiLinkedInProvider(
            @Value("${app.linkedin.search.provider:auto}") String configuredProvider,
            @Value("${app.linkedin.google-cse.api-key:}") String googleApiKey,
            @Value("${app.linkedin.google-cse.cx:}") String googleCx,
            @Value("${app.linkedin.serpapi.api-key:}") String serpApiKey,
            @Value("${app.linkedin.tavily.api-key:}") String tavilyApiKey,
            @Value("${app.linkedin.search.timeout-ms:15000}") int timeoutMs) {
        this.configuredProvider = configuredProvider == null ? "auto" : configuredProvider.trim().toLowerCase(Locale.ROOT);
        this.googleApiKey = safeTrim(googleApiKey);
        this.googleCx = safeTrim(googleCx);
        this.serpApiKey = safeTrim(serpApiKey);
        this.tavilyApiKey = safeTrim(tavilyApiKey);
        this.timeoutMs = Math.max(3000, timeoutMs);
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(this.timeoutMs))
                .build();
    }

    @Override
    public String getProviderId() {
        return resolveActiveBackend();
    }

    @Override
    public boolean isConfigured() {
        return !"none".equals(resolveActiveBackend());
    }

    @Override
    public SourceCapabilitiesResponse getCapabilities() {
        String active = resolveActiveBackend();
        boolean configured = !"none".equals(active);
        String displayName = switch (active) {
            case "google_cse" -> "Google Programmable Search API (Public LinkedIn Posts)";
            case "serpapi" -> "SerpAPI Google Index (Public LinkedIn Posts)";
            case "tavily" -> "Tavily Search API (Public LinkedIn Posts)";
            default -> "Authorized Search API (Not Configured)";
        };

        return new SourceCapabilitiesResponse(
                active,
                displayName,
                configured,
                configured,
                true,
                true,
                true,
                List.of("ALL", "JOBS", "POSTS", "GROUPS"),
                configured,
                false,
                false,
                List.of("ANYONE"),
                true,
                false,
                true,
                "Complies with LinkedIn access rules: only public search-indexed content (jobs, posts, groups) or user-pasted public content is processed. No direct scraping, login cookies, or CAPTCHA bypass is used.",
                configured
                        ? "Active provider: " + displayName + ". Supports Content Type: All, Jobs, Posts, and Groups. Experience range is extracted from content and applied as a post-result filter."
                        : "Set SERPAPI_API_KEY or TAVILY_API_KEY in .env to enable live search of public LinkedIn content (Jobs, Posts, Groups). Manual Post Import works immediately without an API key."
        );
    }

    @Override
    public ProviderSearchResult search(
            String booleanQuery,
            LinkedInSearchFilter filter,
            int page,
            int maxResults,
            BooleanSupplier cancelled) {
        String active = resolveActiveBackend();
        if ("none".equals(active)) {
            return new ProviderSearchResult(
                    false,
                    false,
                    false,
                    0,
                    "No permitted LinkedIn search API provider is configured. Configure GOOGLE_CSE_API_KEY + GOOGLE_CSE_CX, SERPAPI_API_KEY, or TAVILY_API_KEY, or use 'Import LinkedIn Post' to paste permitted public posts directly.",
                    List.of()
            );
        }

        if (cancelled.getAsBoolean()) {
            return new ProviderSearchResult(false, false, true, 0, "Search cancelled before start.", List.of());
        }

        String scopedQuery = buildScopedQuery(booleanQuery, filter);
        LinkedInContentType requestedType = filter != null && filter.contentType() != null
                ? filter.contentType()
                : LinkedInContentType.ALL;
        try {
            ProviderSearchResult rawResult = switch (active) {
                case "google_cse" -> searchGoogleCse(scopedQuery, filter, page, maxResults, cancelled);
                case "serpapi" -> searchSerpApi(scopedQuery, filter, page, maxResults, cancelled);
                case "tavily" -> searchTavily(booleanQuery, filter, maxResults, cancelled);
                default -> new ProviderSearchResult(false, false, false, 0, "Unsupported provider: " + active, List.of());
            };
            if (!rawResult.success() || rawResult.posts().isEmpty()) {
                return rawResult;
            }
            // Enforce strict content-type & known postedDate filtering
            List<DiscoveredPost> filtered = rawResult.posts().stream()
                    .filter(p -> requestedType == LinkedInContentType.ALL || p.contentType() == requestedType)
                    .filter(p -> isWithinDateFilter(p.postedDate(), filter))
                    .toList();
            return new ProviderSearchResult(
                    rawResult.success(),
                    rawResult.rateLimited(),
                    rawResult.cancelled(),
                    rawResult.pagesFetched(),
                    "Discovered " + filtered.size() + " LinkedIn " + requestedType.name().toLowerCase(Locale.ROOT)
                            + " result(s) via " + active
                            + (rawResult.posts().size() > filtered.size()
                            ? " (filtered out " + (rawResult.posts().size() - filtered.size()) + " outside type/date filter)."
                            : "."),
                    filtered
            );
        } catch (RateLimitException ex) {
            log.warn("LinkedIn search provider '{}' rate-limited: {}", active, ex.getMessage());
            return new ProviderSearchResult(false, true, false, 0, "Provider rate limit reached. Please wait and retry: " + ex.getMessage(), List.of());
        } catch (Exception ex) {
            log.warn("LinkedIn search provider '{}' failed: {}", active, ex.getMessage());
            return new ProviderSearchResult(false, false, false, 0, "Provider search failed: " + ex.getMessage(), List.of());
        }
    }

    String buildScopedQuery(String booleanQuery, LinkedInSearchFilter filter) {
        LinkedInContentType contentType = filter != null && filter.contentType() != null
                ? filter.contentType()
                : LinkedInContentType.ALL;
        String siteClause = switch (contentType) {
            case JOBS -> "site:linkedin.com/jobs/view";
            case POSTS -> "(site:linkedin.com/posts OR site:linkedin.com/feed/update)";
            case GROUPS -> "site:linkedin.com/groups";
            case ALL -> "(site:linkedin.com/posts OR site:linkedin.com/jobs/view OR site:linkedin.com/groups)";
        };
        StringBuilder sb = new StringBuilder(siteClause).append(" ");
        sb.append("(").append(booleanQuery.trim()).append(")");
        if (filter != null && filter.locations() != null && !filter.locations().isEmpty()) {
            List<String> validLocs = filter.locations().stream()
                    .filter(l -> l != null && !l.isBlank())
                    .map(String::trim)
                    .toList();
            if (!validLocs.isEmpty()) {
                sb.append(" (");
                for (int i = 0; i < validLocs.size(); i++) {
                    if (i > 0) sb.append(" OR ");
                    String loc = validLocs.get(i);
                    if (loc.contains(" ")) {
                        sb.append('"').append(loc).append('"');
                    } else {
                        sb.append(loc);
                    }
                }
                sb.append(")");
            }
        }
        return sb.toString();
    }

    private ProviderSearchResult searchGoogleCse(
            String scopedQuery,
            LinkedInSearchFilter filter,
            int page,
            int maxResults,
            BooleanSupplier cancelled) throws Exception {
        List<DiscoveredPost> results = new ArrayList<>();
        int startIndex = Math.max(1, (page - 1) * 10 + 1);
        int target = Math.min(maxResults, 30);
        int pagesFetched = 0;

        while (results.size() < target && startIndex <= 91) {
            if (cancelled.getAsBoolean()) {
                return new ProviderSearchResult(true, false, true, pagesFetched, "Search cancelled by user.", results);
            }
            int num = Math.min(10, target - results.size());
            StringBuilder url = new StringBuilder("https://www.googleapis.com/customsearch/v1")
                    .append("?key=").append(encode(googleApiKey))
                    .append("&cx=").append(encode(googleCx))
                    .append("&q=").append(encode(scopedQuery))
                    .append("&start=").append(startIndex)
                    .append("&num=").append(num);
            String dateRestrict = toGoogleDateRestrict(filter == null ? null : filter.datePosted());
            if (dateRestrict != null) {
                url.append("&dateRestrict=").append(dateRestrict);
            }

            String body = executeWithRetry(HttpRequest.newBuilder(URI.create(url.toString()))
                    .timeout(Duration.ofMillis(timeoutMs))
                    .GET()
                    .build(), cancelled);
            pagesFetched++;

            JsonNode root = objectMapper.readTree(body);
            JsonNode items = root.get("items");
            if (items == null || !items.isArray() || items.isEmpty()) {
                break;
            }
            for (JsonNode item : items) {
                String link = textOrNull(item, "link");
                String title = textOrNull(item, "title");
                String snippet = textOrNull(item, "snippet");
                if (link == null || snippet == null || snippet.isBlank()) {
                    continue;
                }
                results.add(toDiscoveredPost(link, title, snippet));
            }
            if (items.size() < num) {
                break;
            }
            startIndex += num;
        }

        return new ProviderSearchResult(true, false, false, pagesFetched,
                "Discovered " + results.size() + " public LinkedIn post(s) via Google Programmable Search API.", results);
    }

    private ProviderSearchResult searchSerpApi(
            String scopedQuery,
            LinkedInSearchFilter filter,
            int page,
            int maxResults,
            BooleanSupplier cancelled) throws Exception {
        List<DiscoveredPost> results = new ArrayList<>();
        int start = Math.max(0, (page - 1) * 10);
        int target = Math.min(maxResults, 30);
        int pagesFetched = 0;

        while (results.size() < target) {
            if (cancelled.getAsBoolean()) {
                return new ProviderSearchResult(true, false, true, pagesFetched, "Search cancelled by user.", results);
            }
            int num = Math.min(10, target - results.size());
            StringBuilder url = new StringBuilder("https://serpapi.com/search.json")
                    .append("?engine=google")
                    .append("&api_key=").append(encode(serpApiKey))
                    .append("&q=").append(encode(scopedQuery))
                    .append("&start=").append(start)
                    .append("&num=").append(num);
            String tbs = toSerpApiTbs(filter == null ? null : filter.datePosted());
            if (tbs != null) {
                url.append("&tbs=").append(encode(tbs));
            }

            String body = executeWithRetry(HttpRequest.newBuilder(URI.create(url.toString()))
                    .timeout(Duration.ofMillis(timeoutMs))
                    .GET()
                    .build(), cancelled);
            pagesFetched++;

            JsonNode root = objectMapper.readTree(body);
            JsonNode organic = root.get("organic_results");
            if (organic == null || !organic.isArray() || organic.isEmpty()) {
                break;
            }
            for (JsonNode item : organic) {
                String link = textOrNull(item, "link");
                String title = textOrNull(item, "title");
                String snippet = textOrNull(item, "snippet");
                if (link == null || snippet == null || snippet.isBlank()) {
                    continue;
                }
                DiscoveredPost post = toDiscoveredPost(link, title, snippet);
                String rawDate = textOrNull(item, "date");
                LocalDate parsedDate = parseRelativeDate(rawDate);
                if (parsedDate != null) {
                    post = new DiscoveredPost(post.sourcePostId(), post.postUrl(), post.content(),
                            parsedDate, post.authorName(), post.authorProfileUrl(), post.authorDesignation(),
                            post.companyName(), post.contentType());
                }
                results.add(post);
            }
            if (organic.size() < num) {
                break;
            }
            start += num;
        }

        return new ProviderSearchResult(true, false, false, pagesFetched,
                "Discovered " + results.size() + " public LinkedIn post(s) via SerpAPI.", results);
    }

    private ProviderSearchResult searchTavily(
            String booleanQuery,
            LinkedInSearchFilter filter,
            int maxResults,
            BooleanSupplier cancelled) throws Exception {
        if (cancelled.getAsBoolean()) {
            return new ProviderSearchResult(true, false, true, 0, "Search cancelled by user.", List.of());
        }
        LinkedInContentType contentType = filter != null && filter.contentType() != null
                ? filter.contentType()
                : LinkedInContentType.ALL;
        List<String> includeDomains = switch (contentType) {
            case POSTS -> List.of("linkedin.com/posts", "linkedin.com/feed/update");
            case JOBS -> List.of("linkedin.com/jobs/view");
            case GROUPS -> List.of("linkedin.com/groups");
            case ALL -> List.of("linkedin.com/posts", "linkedin.com/jobs/view", "linkedin.com/groups");
        };

        StringBuilder tavilyQuery = new StringBuilder(booleanQuery.trim());
        if (filter != null && filter.locations() != null && !filter.locations().isEmpty()) {
            List<String> validLocs = filter.locations().stream()
                    .filter(l -> l != null && !l.isBlank())
                    .map(String::trim)
                    .toList();
            if (!validLocs.isEmpty()) {
                tavilyQuery.append(" ").append(String.join(" OR ", validLocs));
            }
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("api_key", tavilyApiKey);
        payload.put("query", tavilyQuery.toString());
        payload.put("search_depth", "advanced");
        payload.put("max_results", Math.min(Math.max(maxResults, 10), 20));
        payload.put("include_domains", includeDomains);

        DatePostedFilter dateFilter = filter == null ? null : filter.datePosted();
        String timeRange = toTavilyTimeRange(dateFilter);
        if (timeRange != null) {
            payload.put("time_range", timeRange);
        } else if (dateFilter == DatePostedFilter.CUSTOM && filter.customDateFrom() != null) {
            payload.put("start_date", filter.customDateFrom().toString());
            if (filter.customDateTo() != null) {
                payload.put("end_date", filter.customDateTo().toString());
            }
        }

        String jsonBody = objectMapper.writeValueAsString(payload);
        String body = executeWithRetry(HttpRequest.newBuilder(URI.create("https://api.tavily.com/search"))
                .timeout(Duration.ofMillis(timeoutMs))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                .build(), cancelled);

        JsonNode root = objectMapper.readTree(body);
        JsonNode arr = root.get("results");
        List<DiscoveredPost> results = new ArrayList<>();
        if (arr != null && arr.isArray()) {
            for (JsonNode item : arr) {
                String link = textOrNull(item, "url");
                String title = textOrNull(item, "title");
                String content = textOrNull(item, "content");
                if (link == null || content == null || content.isBlank()) {
                    continue;
                }
                DiscoveredPost post = toDiscoveredPost(link, title, content);
                if (post.postedDate() == null) {
                    LocalDate pubDate = parseIsoDate(textOrNull(item, "published_date"));
                    if (pubDate != null) {
                        post = new DiscoveredPost(post.sourcePostId(), post.postUrl(), post.content(),
                                pubDate, post.authorName(), post.authorProfileUrl(), post.authorDesignation(),
                                post.companyName(), post.contentType());
                    }
                }
                results.add(post);
            }
        }
        return new ProviderSearchResult(true, false, false, 1,
                "Discovered " + results.size() + " public LinkedIn result(s) via Tavily Search API.", results);
    }

    private String executeWithRetry(HttpRequest request, BooleanSupplier cancelled) throws Exception {
        long backoffMs = 500;
        Exception lastEx = null;
        for (int attempt = 0; attempt <= MAX_RETRIES; attempt++) {
            if (cancelled.getAsBoolean()) {
                throw new InterruptedException("Search cancelled");
            }
            try {
                HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
                int status = response.statusCode();
                if (status >= 200 && status < 300) {
                    return response.body();
                }
                if (status == 429) {
                    if (attempt == MAX_RETRIES) {
                        throw new RateLimitException("HTTP 429 from search provider");
                    }
                    Thread.sleep(backoffMs);
                    backoffMs *= 2;
                    continue;
                }
                if (status >= 500 && attempt < MAX_RETRIES) {
                    Thread.sleep(backoffMs);
                    backoffMs *= 2;
                    continue;
                }
                throw new IllegalStateException("Search API returned HTTP " + status);
            } catch (RateLimitException ex) {
                throw ex;
            } catch (Exception ex) {
                lastEx = ex;
                if (attempt < MAX_RETRIES) {
                    Thread.sleep(backoffMs);
                    backoffMs *= 2;
                }
            }
        }
        throw lastEx != null ? lastEx : new IllegalStateException("Search API request failed");
    }

    private DiscoveredPost toDiscoveredPost(String link, String title, String snippet) {
        String sourcePostId = LinkedInPostExtractionUtil.extractSourcePostId(null, link);
        String rawContent = (title != null && !title.isBlank() ? title.trim() + "\n" : "") + snippet.trim();
        String content = LinkedInPostExtractionUtil.cleanPrimaryPostContent(rawContent);
        LinkedInContentType contentType = LinkedInPostExtractionUtil.classifyContentType(link, content);
        String authorName = contentType == LinkedInContentType.GROUPS ? null : extractAuthorFromTitle(title);
        // Prefer exact Snowflake ID date over fuzzy relative text
        LocalDate postedDate = LinkedInPostExtractionUtil.extractPostedDateFromLinkedInUrl(sourcePostId, link);
        if (postedDate == null) {
            postedDate = parseRelativeDate(snippet);
        }
        return new DiscoveredPost(sourcePostId, link, content, postedDate, authorName, null, null, null, contentType);
    }

    String extractAuthorFromTitle(String title) {
        if (title == null || title.isBlank()) {
            return null;
        }
        String trimmed = title.trim();
        // LinkedIn topic pages use "Topic | Author Name posted on the topic | LinkedIn"
        if (trimmed.contains("|")) {
            String[] parts = trimmed.split("\\|");
            for (String part : parts) {
                String p = part.trim();
                int postedIdx = p.toLowerCase(Locale.ROOT).indexOf(" posted on the topic");
                if (postedIdx > 0) {
                    String author = p.substring(0, postedIdx).trim();
                    if (!author.isEmpty() && author.length() <= 80) {
                        return author;
                    }
                }
            }
            if (parts.length >= 2) {
                String left = parts[0].trim();
                String right = parts[1].trim();
                if (left.startsWith("#") && !right.isEmpty() && right.length() <= 80
                        && !right.toLowerCase(Locale.ROOT).contains("linkedin")) {
                    return right;
                }
            }
        }
        Matcher m = LINKEDIN_TITLE_AUTHOR_PATTERN.matcher(trimmed);
        if (m.find()) {
            String candidate = m.group(1).trim();
            if (!candidate.isEmpty() && candidate.length() <= 80
                    && !candidate.startsWith("#")
                    && !candidate.toLowerCase(Locale.ROOT).contains("linkedin")
                    && !candidate.toLowerCase(Locale.ROOT).startsWith("hiring")) {
                return candidate;
            }
        }
        return null;
    }

    boolean isWithinDateFilter(LocalDate postedDate, LinkedInSearchFilter filter) {
        if (postedDate == null || filter == null || filter.datePosted() == null) {
            return true;
        }
        LocalDate today = LocalDate.now();
        return switch (filter.datePosted()) {
            case PAST_24H -> !postedDate.isBefore(today.minusDays(1));
            case PAST_WEEK -> !postedDate.isBefore(today.minusDays(7));
            case PAST_MONTH -> !postedDate.isBefore(today.minusDays(30));
            case CUSTOM -> (filter.customDateFrom() == null || !postedDate.isBefore(filter.customDateFrom()))
                    && (filter.customDateTo() == null || !postedDate.isAfter(filter.customDateTo()));
            case ANY -> true;
        };
    }

    private LocalDate parseIsoDate(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String trimmed = raw.trim();
        try {
            if (trimmed.length() >= 10) {
                return LocalDate.parse(trimmed.substring(0, 10));
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private String toTavilyTimeRange(DatePostedFilter filter) {
        if (filter == null) return null;
        return switch (filter) {
            case PAST_24H -> "day";
            case PAST_WEEK -> "week";
            case PAST_MONTH -> "month";
            default -> null;
        };
    }

    private LocalDate parseRelativeDate(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        Matcher m = RELATIVE_DATE_PATTERN.matcher(text);
        if (!m.find()) {
            return null;
        }
        int amount = Integer.parseInt(m.group(1));
        String unit = m.group(2).toLowerCase(Locale.ROOT);
        LocalDate today = LocalDate.now();
        return switch (unit) {
            case "hour", "hr" -> amount >= 24 ? today.minusDays(amount / 24) : today;
            case "day" -> today.minusDays(amount);
            case "week" -> today.minusWeeks(amount);
            case "month" -> today.minusMonths(amount);
            default -> null;
        };
    }

    private String toGoogleDateRestrict(DatePostedFilter filter) {
        if (filter == null) return null;
        return switch (filter) {
            case PAST_24H -> "d1";
            case PAST_WEEK -> "w1";
            case PAST_MONTH -> "m1";
            default -> null;
        };
    }

    private String toSerpApiTbs(DatePostedFilter filter) {
        if (filter == null) return null;
        return switch (filter) {
            case PAST_24H -> "qdr:d";
            case PAST_WEEK -> "qdr:w";
            case PAST_MONTH -> "qdr:m";
            default -> null;
        };
    }

    private String resolveActiveBackend() {
        boolean hasGoogle = !googleApiKey.isEmpty() && !googleCx.isEmpty();
        boolean hasSerp = !serpApiKey.isEmpty();
        boolean hasTavily = !tavilyApiKey.isEmpty();

        if ("google_cse".equals(configuredProvider)) return hasGoogle ? "google_cse" : "none";
        if ("serpapi".equals(configuredProvider)) return hasSerp ? "serpapi" : "none";
        if ("tavily".equals(configuredProvider)) return hasTavily ? "tavily" : "none";
        if ("none".equals(configuredProvider)) return "none";

        if (hasGoogle) return "google_cse";
        if (hasSerp) return "serpapi";
        if (hasTavily) return "tavily";
        return "none";
    }

    private String textOrNull(JsonNode node, String field) {
        JsonNode val = node.get(field);
        return (val != null && val.isString() && !val.asString().isBlank()) ? val.asString().trim() : null;
    }

    private String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    private String safeTrim(String value) {
        return value == null ? "" : value.trim();
    }

    private static final class RateLimitException extends RuntimeException {
        RateLimitException(String message) {
            super(message);
        }
    }
}
