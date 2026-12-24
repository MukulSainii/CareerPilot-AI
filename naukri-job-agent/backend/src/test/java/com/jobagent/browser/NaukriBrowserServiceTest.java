package com.jobagent.browser;

import com.jobagent.config.BrowserConfig;
import com.jobagent.dto.JobSearchRequest;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class NaukriBrowserServiceTest {

    @Test
    void returnsManualFallbackWhenBrowserAutomationDisabled() {
        BrowserConfig config = new BrowserConfig();
        config.setEnabled(false);

        NaukriBrowserService service = new NaukriBrowserService(config);
        BrowserAutomationService.BrowserSearchResult result = service.searchJobs(
                new JobSearchRequest("Java Full Stack Developer", "Pune", 4, 10)
        );

        assertThat(result.manualFallbackRequired()).isTrue();
        assertThat(result.jobs()).isEmpty();
        assertThat(result.message()).contains("disabled");
    }

    @Test
    void buildsCleanPermittedNaukriSearchUrl() {
        NaukriBrowserService service = new NaukriBrowserService(new BrowserConfig());
        String url = service.buildPermittedSearchUrl(
                new JobSearchRequest("Spring Boot Developer", "Bangalore", 4, 10)
        );

        assertThat(url).startsWith("https://www.naukri.com/spring-boot-developer-jobs-in-bangalore?");
        assertThat(url).contains("k=Spring+Boot+Developer");
        assertThat(url).contains("l=Bangalore");
        assertThat(url).contains("experience=4");
    }

    @Test
    void manualLoginSessionReturnsDisabledMessageWhenBrowserDisabled() {
        BrowserConfig config = new BrowserConfig();
        config.setEnabled(false);

        NaukriBrowserService service = new NaukriBrowserService(config);
        BrowserAutomationService.ManualLoginResult result = service.openManualLoginSession();

        assertThat(result.launched()).isFalse();
        assertThat(result.message()).contains("disabled");
    }

    @Test
    void appendsJobAgeParamAndParsesRelativePostedDates() {
        NaukriBrowserService service = new NaukriBrowserService(new BrowserConfig());
        String url = service.buildPermittedSearchUrl(
                new JobSearchRequest("Java Developer", "Pune", 3, 10, 3)
        );
        assertThat(url).contains("jobAge=3");

        java.time.LocalDate today = java.time.LocalDate.now();
        assertThat(service.parsePostedDate("Just now")).isEqualTo(today);
        assertThat(service.parsePostedDate("Few hours ago")).isEqualTo(today);
        assertThat(service.parsePostedDate("1 day ago")).isEqualTo(today.minusDays(1));
        assertThat(service.parsePostedDate("3 days ago")).isEqualTo(today.minusDays(3));
        assertThat(service.parsePostedDate("30+ days ago")).isEqualTo(today.minusDays(30));
        assertThat(service.parsePostedDate(null)).isNull();
    }
}
