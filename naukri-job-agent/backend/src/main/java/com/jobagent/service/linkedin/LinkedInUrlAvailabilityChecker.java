package com.jobagent.service.linkedin;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Locale;

/**
 * Lightweight, compliant public URL reachability check for LinkedIn links returned by search APIs.
 * - No login, no cookies, no scraping, and no anti-bot bypass.
 * - Does not follow redirects: immediately checks 3xx Location headers for signup/login/authwall
 *   and checks definitive 404/410 responses.
 * - Any inconclusive result (429, 999, timeout, network error) returns UNKNOWN so valid posts
 *   are never falsely dropped.
 */
@Component
public class LinkedInUrlAvailabilityChecker {

    private static final Logger log = LoggerFactory.getLogger(LinkedInUrlAvailabilityChecker.class);

    public enum AvailabilityStatus {
        AVAILABLE,
        UNAVAILABLE,
        UNKNOWN
    }

    private final boolean enabled;
    private final int timeoutMs;
    private final HttpClient httpClient;

    public LinkedInUrlAvailabilityChecker(
            @Value("${app.linkedin.verify-url-availability:true}") boolean enabled,
            @Value("${app.linkedin.verify-timeout-ms:4000}") int timeoutMs) {
        this.enabled = enabled;
        this.timeoutMs = Math.max(1000, timeoutMs);
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(this.timeoutMs))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();
    }

    public boolean isEnabled() {
        return enabled;
    }

    public AvailabilityStatus check(String rawUrl) {
        if (!enabled || rawUrl == null || rawUrl.isBlank()) {
            return AvailabilityStatus.UNKNOWN;
        }
        URI uri;
        try {
            uri = URI.create(rawUrl.trim());
            String scheme = uri.getScheme();
            if (scheme == null || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))) {
                return AvailabilityStatus.UNAVAILABLE;
            }
        } catch (IllegalArgumentException ex) {
            return AvailabilityStatus.UNAVAILABLE;
        }

        try {
            HttpRequest request = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofMillis(timeoutMs))
                    .header("User-Agent", "Mozilla/5.0")
                    .GET()
                    .build();
            HttpResponse<Void> response = httpClient.send(request, HttpResponse.BodyHandlers.discarding());
            int status = response.statusCode();
            String location = response.headers().firstValue("Location").orElse(null);
            return classifyResponse(status, location);
        } catch (Exception ex) {
            log.debug("URL availability check inconclusive for {}: {}", rawUrl, ex.getMessage());
            return AvailabilityStatus.UNKNOWN;
        }
    }

    AvailabilityStatus classifyResponse(int statusCode, String locationHeader) {
        if (statusCode == 404 || statusCode == 410) {
            return AvailabilityStatus.UNAVAILABLE;
        }
        if (statusCode >= 300 && statusCode < 400 && locationHeader != null) {
            String lower = locationHeader.toLowerCase(Locale.ROOT);
            if (lower.contains("/signup/")
                    || lower.contains("cold-join")
                    || lower.contains("/login")
                    || lower.contains("/uas/login")
                    || lower.contains("/authwall")
                    || lower.contains("/404")) {
                return AvailabilityStatus.UNAVAILABLE;
            }
            return AvailabilityStatus.AVAILABLE;
        }
        if (statusCode >= 200 && statusCode < 300) {
            return AvailabilityStatus.AVAILABLE;
        }
        // 429, 999 (LinkedIn bot throttle), 5xx, etc. -> inconclusive; keep the result
        return AvailabilityStatus.UNKNOWN;
    }
}
