package com.jobagent.browser;

import com.jobagent.config.BrowserConfig;
import com.jobagent.dto.JobImportRequest;
import com.jobagent.dto.JobSearchRequest;
import com.jobagent.entity.enums.JobSource;
import com.jobagent.util.KeywordMatcher;
import com.microsoft.playwright.BrowserContext;
import com.microsoft.playwright.BrowserType;
import com.microsoft.playwright.ElementHandle;
import com.microsoft.playwright.Page;
import com.microsoft.playwright.Playwright;
import com.microsoft.playwright.PlaywrightException;
import com.microsoft.playwright.TimeoutError;
import com.microsoft.playwright.options.LoadState;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Permitted Playwright Java integration for Naukri job discovery.
 *
 * Security & compliance rules:
 * - Disabled by default (app.browser.enabled=false).
 * - Uses a local persistent browser profile so the user logs in manually.
 * - Never stores Naukri credentials in source code.
 * - Never bypasses CAPTCHAs, login walls, rate limits, or website access controls.
 * - Stops immediately and requests manual import if automated access is restricted.
 */
@Service
public class NaukriBrowserService implements BrowserAutomationService {

    private static final Logger log = LoggerFactory.getLogger(NaukriBrowserService.class);
    private static final int DEFAULT_MAX_RESULTS = 10;
    private static final String NAUKRI_LOGIN_URL = "https://www.naukri.com/nlogin/login";
    private static final String SKILL_TAGS_SELECTOR = "ul.tags-gt li, ul.tags li, li.tag-li, span.tag-li, a.tag-li";
    private static final Pattern OVERFLOW_BADGE_PATTERN = Pattern.compile("^\\+\\d+$");
    private static final long LOGIN_WINDOW_MAX_MINUTES = 10L;
    private static final Pattern DAYS_AGO_PATTERN = Pattern.compile("(\\d+)\\+?\\s*day");

    private final BrowserConfig browserConfig;
    private final AtomicBoolean loginInProgress = new AtomicBoolean(false);

    public NaukriBrowserService(BrowserConfig browserConfig) {
        this.browserConfig = browserConfig;
    }

    @Override
    public boolean isEnabled() {
        return browserConfig.isEnabled();
    }

    @Override
    public ManualLoginResult openManualLoginSession() {
        if (!browserConfig.isEnabled()) {
            return new ManualLoginResult(
                    false,
                    "Automated browser access is disabled. Set BROWSER_AUTOMATION_ENABLED=true in .env and restart the backend."
            );
        }
        if (!loginInProgress.compareAndSet(false, true)) {
            return new ManualLoginResult(
                    true,
                    "A manual login browser window is already open. Please finish logging in there and close it when done."
            );
        }

        Path userDataPath = Paths.get(browserConfig.getUserDataDir()).toAbsolutePath().normalize();
        Thread loginThread = new Thread(() -> runManualLoginWindow(userDataPath), "naukri-manual-login");
        loginThread.setDaemon(true);
        loginThread.start();

        return new ManualLoginResult(
                true,
                "Opening a visible browser window for manual Naukri login. "
                        + "Sign in yourself (complete any 2FA/CAPTCHA), then close the browser window to save the session."
        );
    }

    private void runManualLoginWindow(Path userDataPath) {
        log.info("Launching manual login browser window using profile dir {}", userDataPath);
        try (Playwright playwright = Playwright.create()) {
            BrowserType.LaunchPersistentContextOptions options = new BrowserType.LaunchPersistentContextOptions()
                    .setHeadless(false)
                    .setTimeout((double) browserConfig.getTimeoutMs());

            try (BrowserContext context = playwright.chromium().launchPersistentContext(userDataPath, options)) {
                CountDownLatch closed = new CountDownLatch(1);
                context.onClose(ctx -> closed.countDown());

                Page page = context.pages().isEmpty() ? context.newPage() : context.pages().getFirst();
                page.navigate(NAUKRI_LOGIN_URL);

                // Wait purely for the user to finish signing in manually and close the window
                boolean completed = closed.await(LOGIN_WINDOW_MAX_MINUTES, TimeUnit.MINUTES);
                if (!completed) {
                    log.info("Manual login browser window reached {} min limit; closing cleanly.", LOGIN_WINDOW_MAX_MINUTES);
                } else {
                    log.info("Manual login browser window closed; persistent session saved.");
                }
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            log.warn("Manual login browser thread interrupted.");
        } catch (PlaywrightException ex) {
            log.warn("Failed to open manual login browser window: {}", ex.getMessage());
        } finally {
            loginInProgress.set(false);
        }
    }

    @Override
    public BrowserSearchResult searchJobs(JobSearchRequest request) {
        if (!browserConfig.isEnabled()) {
            return new BrowserSearchResult(
                    true,
                    "Automated browser search is disabled (BROWSER_AUTOMATION_ENABLED=false). "
                            + "Please use manual job URL entry or paste the job description to import jobs safely.",
                    List.of()
            );
        }

        String searchUrl = buildPermittedSearchUrl(request);
        int limit = request.maxResults() != null ? request.maxResults() : DEFAULT_MAX_RESULTS;
        Path userDataPath = Paths.get(browserConfig.getUserDataDir()).toAbsolutePath().normalize();

        log.info("Starting permitted Naukri search (headless={}) for role='{}', location='{}'",
                browserConfig.isHeadless(), request.title(), request.location());

        try (Playwright playwright = Playwright.create()) {
            BrowserType.LaunchPersistentContextOptions options = new BrowserType.LaunchPersistentContextOptions()
                    .setHeadless(browserConfig.isHeadless())
                    .setTimeout((double) browserConfig.getTimeoutMs());

            try (BrowserContext context = playwright.chromium().launchPersistentContext(userDataPath, options)) {
                Page page = context.pages().isEmpty() ? context.newPage() : context.pages().getFirst();
                page.setDefaultTimeout(browserConfig.getTimeoutMs());
                page.navigate(searchUrl);
                page.waitForLoadState(LoadState.DOMCONTENTLOADED);

                if (isAccessRestricted(page)) {
                    log.warn("Access control, login prompt, or CAPTCHA detected on {}. Stopping without bypass.",
                            page.url());
                    return new BrowserSearchResult(
                            true,
                            "Naukri requested manual login, CAPTCHA, or access verification. "
                                    + "Automation stopped immediately to comply with access controls. "
                                    + "Please log in manually or use manual job URL / description import.",
                            List.of()
                    );
                }

                // Wait briefly for client-rendered job cards (without hanging on background ad scripts)
                try {
                    page.waitForSelector(
                            "article.jobTuple, div.srp-jobtuple-wrapper",
                            new Page.WaitForSelectorOptions().setTimeout(8000)
                    );
                } catch (TimeoutError ignored) {
                    log.debug("Timed out waiting for job card selector on {}", page.url());
                }

                CardExtractionResult extraction = extractVisibleJobCards(
                        page, request, limit, KeywordMatcher.DEFAULT_REQUIRED_KEYWORD
                );
                if (extraction.totalCardsSeen() == 0) {
                    return new BrowserSearchResult(
                            true,
                            "No job listings could be extracted from the current page layout. "
                                    + "Use manual job URL or pasted job description import instead.",
                            List.of()
                    );
                }
                if (extraction.jobs().isEmpty()) {
                    return new BrowserSearchResult(
                            false,
                            "Checked " + extraction.totalCardsSeen() + " job listing(s), but none contained keyword '"
                                    + KeywordMatcher.DEFAULT_REQUIRED_KEYWORD + "' in description or skills.",
                            List.of()
                    );
                }

                String message = "Discovered " + extraction.jobs().size()
                        + " job listing(s) matching keyword '" + KeywordMatcher.DEFAULT_REQUIRED_KEYWORD
                        + "' in description or skills via permitted browser session";
                if (extraction.filteredOut() > 0) {
                    message += " (filtered out " + extraction.filteredOut() + " non-matching listing(s))";
                }
                return new BrowserSearchResult(false, message + ".", extraction.jobs());
            }
        } catch (PlaywrightException ex) {
            log.warn("Playwright browser search unavailable or blocked: {}", ex.getMessage());
            return new BrowserSearchResult(
                    true,
                    "Browser automation could not complete (" + ex.getMessage() + "). "
                            + "Please use manual job URL entry or pasted job description import.",
                    List.of()
            );
        }
    }

    String buildPermittedSearchUrl(JobSearchRequest request) {
        String keywordSlug = slugify(request.title());
        StringBuilder url = new StringBuilder("https://www.naukri.com/")
                .append(keywordSlug)
                .append("-jobs");

        if (request.location() != null && !request.location().isBlank()) {
            url.append("-in-").append(slugify(request.location()));
        }

        List<String> params = new ArrayList<>();
        params.add("k=" + URLEncoder.encode(request.title().trim(), StandardCharsets.UTF_8));
        if (request.location() != null && !request.location().isBlank()) {
            params.add("l=" + URLEncoder.encode(request.location().trim(), StandardCharsets.UTF_8));
        }
        if (request.experienceYears() != null) {
            params.add("experience=" + request.experienceYears());
        }
        if (request.postedWithinDays() != null) {
            params.add("jobAge=" + request.postedWithinDays());
        }
        return url + "?" + String.join("&", params);
    }

    private boolean isAccessRestricted(Page page) {
        String currentUrl = page.url().toLowerCase(Locale.ROOT);
        if (currentUrl.contains("login") || currentUrl.contains("captcha") || currentUrl.contains("access-denied")) {
            return true;
        }
        String content = page.content().toLowerCase(Locale.ROOT);
        return content.contains("access denied")
                || content.contains("verify you are human")
                || content.contains("recaptcha")
                || content.contains("hcaptcha")
                || content.contains("cloudflare");
    }

    record CardExtractionResult(List<JobImportRequest> jobs, int totalCardsSeen, int filteredOut) {
    }

    private CardExtractionResult extractVisibleJobCards(
            Page page,
            JobSearchRequest request,
            int limit,
            String requiredKeyword) {
        List<JobImportRequest> results = new ArrayList<>();
        List<ElementHandle> cards = page.querySelectorAll("article.jobTuple, div.srp-jobtuple-wrapper");
        int totalValidCards = 0;
        int filteredOut = 0;

        for (ElementHandle card : cards) {
            if (results.size() >= limit) {
                break;
            }
            ElementHandle titleEl = card.querySelector("a.title");
            ElementHandle companyEl = card.querySelector("a.comp-name, a.subTitle");
            ElementHandle locationEl = card.querySelector("span.locWdth, li.location span");
            ElementHandle descEl = card.querySelector("span.job-desc, div.job-description");
            ElementHandle postedEl = card.querySelector("span.job-post-day, span.fleft.fw500, div.type.br2 span");

            if (titleEl == null || companyEl == null) {
                continue;
            }

            String title = safeText(titleEl);
            String company = safeText(companyEl);
            String url = titleEl.getAttribute("href");
            String location = locationEl != null ? safeText(locationEl) : request.location();
            String rawDescription = descEl != null ? safeText(descEl) : "";
            List<String> cardSkills = extractCardSkills(card);
            LocalDate postedDate = parsePostedDate(postedEl != null ? safeText(postedEl) : null);

            if (title.isBlank() || company.isBlank()) {
                continue;
            }
            totalValidCards++;

            if (!KeywordMatcher.matchesKeywordInDescriptionOrSkills(rawDescription, cardSkills, requiredKeyword)) {
                filteredOut++;
                log.debug("Skipping listing '{}' at '{}' — missing keyword '{}' in description or skills.",
                        title, company, requiredKeyword);
                continue;
            }

            String description = buildDescriptionWithSkills(title, company, rawDescription, cardSkills);

            results.add(new JobImportRequest(
                    card.getAttribute("data-job-id"),
                    title,
                    company,
                    location,
                    request.experienceYears(),
                    request.experienceYears(),
                    null,
                    null,
                    description,
                    url,
                    postedDate,
                    JobSource.NAUKRI
            ));
        }
        return new CardExtractionResult(results, totalValidCards, filteredOut);
    }

    private List<String> extractCardSkills(ElementHandle card) {
        List<ElementHandle> skillElements = card.querySelectorAll(SKILL_TAGS_SELECTOR);
        return normalizeSkillTags(skillElements.stream().map(this::safeText).toList());
    }

    List<String> normalizeSkillTags(List<String> rawTags) {
        if (rawTags == null || rawTags.isEmpty()) {
            return List.of();
        }
        Map<String, String> deduplicated = new LinkedHashMap<>();
        for (String tag : rawTags) {
            if (tag == null) {
                continue;
            }
            String trimmed = tag.trim();
            if (trimmed.isEmpty() || trimmed.equals("...") || trimmed.equals("…")
                    || OVERFLOW_BADGE_PATTERN.matcher(trimmed).matches()) {
                continue;
            }
            deduplicated.putIfAbsent(trimmed.toLowerCase(Locale.ROOT), trimmed);
        }
        return new ArrayList<>(deduplicated.values());
    }

    String buildDescriptionWithSkills(String title, String company, String rawDescription, List<String> cardSkills) {
        String base = rawDescription == null ? "" : rawDescription.trim();
        if (base.isEmpty()) {
            base = "Imported listing preview for " + title + " at " + company
                    + ". Open the job URL to paste the full job description for accurate AI analysis.";
        }
        if (cardSkills != null && !cardSkills.isEmpty()) {
            return base + "\nSkills: " + String.join(", ", cardSkills);
        }
        return base;
    }

    LocalDate parsePostedDate(String rawText) {
        if (rawText == null || rawText.isBlank()) {
            return null;
        }
        String lower = rawText.trim().toLowerCase(Locale.ROOT);
        LocalDate today = LocalDate.now();
        if (lower.contains("just now") || lower.contains("today") || lower.contains("hour") || lower.contains("minute") || lower.contains("few")) {
            return today;
        }
        Matcher matcher = DAYS_AGO_PATTERN.matcher(lower);
        if (matcher.find()) {
            try {
                int daysAgo = Integer.parseInt(matcher.group(1));
                return today.minusDays(daysAgo);
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private String safeText(ElementHandle handle) {
        String text = handle.innerText();
        return text == null ? "" : text.trim();
    }

    private String slugify(String input) {
        return input.trim()
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
    }
}
