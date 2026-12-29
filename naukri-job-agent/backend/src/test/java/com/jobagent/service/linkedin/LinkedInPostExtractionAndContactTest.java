package com.jobagent.service.linkedin;

import com.jobagent.dto.LinkedInSearchFilter;
import com.jobagent.entity.enums.DatePostedFilter;
import com.jobagent.entity.enums.LinkedInContentType;
import com.jobagent.entity.enums.WorkMode;
import com.jobagent.util.LinkedInPostExtractionUtil;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class LinkedInPostExtractionAndContactTest {

    private final LinkedInPostExtractionService extractionService = new LinkedInPostExtractionService();

    @Test
    void extractsMultiplePositionsAndAvoidsRecruiterExperienceConfusion() {
        String post = """
                I have 11+ years of experience in Talent Acquisition at Acme Tech.
                We are hiring immediately for the following Hybrid roles in Bengaluru and Pune:
                1. Java Full Stack Developer
                2. Senior Spring Boot Developer
                Required Experience: 3-5 years
                Skills: Java, Spring Boot, Microservices, React, MySQL, Kafka
                CTC: 18-24 LPA
                Send your resume to careers@acmetech.in or call +91 9876543210.
                """;

        var result = extractionService.extract(post, "Acme Tech", "Talent Acquisition Lead");
        assertThat(result.genuineHiringOpportunity()).isTrue();
        assertThat(result.positions()).hasSizeGreaterThanOrEqualTo(2);
        assertThat(result.authorType()).isEqualTo("RECRUITER");

        var first = result.positions().getFirst();
        assertThat(first.experienceMin()).isEqualTo(3);
        assertThat(first.experienceMax()).isEqualTo(5);
        assertThat(first.workMode()).isEqualTo(WorkMode.HYBRID);
        assertThat(first.location()).contains("Bangalore").contains("Pune");
        assertThat(first.requiredSkills()).contains("Java", "Spring Boot", "Microservices", "React", "MySQL", "Kafka");
        assertThat(first.salaryText()).contains("18-24 LPA");
    }

    @Test
    void rejectsOpenToWorkPostsAsNotGenuineHiring() {
        String post = "I am #opentowork with 4 years of Java and Spring Boot experience, looking for a job change.";
        var result = extractionService.extract(post, null, null);
        assertThat(result.genuineHiringOpportunity()).isFalse();
    }

    @Test
    void validatesEmailsPhonesAndNormalizedUrlsStrictly() {
        assertThat(LinkedInPostExtractionUtil.isValidEmail("hr.team@company.co.in")).isTrue();
        assertThat(LinkedInPostExtractionUtil.isValidEmail("invalid..email@company.com")).isFalse();
        assertThat(LinkedInPostExtractionUtil.isValidEmail("not-an-email")).isFalse();

        assertThat(LinkedInPostExtractionUtil.extractFirstPublicEmail("Drop CV at hiring@fintech.io.")).isEqualTo("hiring@fintech.io");
        assertThat(LinkedInPostExtractionUtil.extractFirstPublicEmail("DM me for referral!")).isNull();

        assertThat(LinkedInPostExtractionUtil.isValidPhone("+91 98765 43210")).isTrue();
        assertThat(LinkedInPostExtractionUtil.isValidPhone("9999999999")).isFalse();
        assertThat(LinkedInPostExtractionUtil.isValidPhone("12345")).isFalse();

        assertThat(LinkedInPostExtractionUtil.extractFirstPublicPhone("Call +91 98765 43210 for urgent hiring")).isEqualTo("+91 98765 43210");
        assertThat(LinkedInPostExtractionUtil.extractFirstPublicPhone("See post activity-7281928374918273645 for info")).isNull();

        String u1 = LinkedInPostExtractionUtil.normalizeUrl("https://www.linkedin.com/posts/alice_java-activity-1234567890123456789-abcd/?utm_source=share#top");
        String u2 = LinkedInPostExtractionUtil.normalizeUrl("https://www.linkedin.com/posts/alice_java-activity-1234567890123456789-abcd/");
        assertThat(u1).isEqualTo(u2);
        assertThat(LinkedInPostExtractionUtil.extractSourcePostId(null, u1)).isEqualTo("1234567890123456789");

        assertThat(LinkedInPostExtractionUtil.isValidLinkedInProfileUrl("https://www.linkedin.com/in/recruiter-name")).isTrue();
        assertThat(LinkedInPostExtractionUtil.isValidLinkedInProfileUrl("https://evil.example.com/in/fake")).isFalse();
    }

    @Test
    void classifiesContentTypesAndBuildsContentTypeScopedQueries() {
        assertThat(LinkedInPostExtractionUtil.classifyContentType(
                "https://in.linkedin.com/jobs/view/java-developer-at-evtaar-4325367804", "Java Developer"))
                .isEqualTo(LinkedInContentType.JOBS);
        assertThat(LinkedInPostExtractionUtil.classifyContentType(
                "https://www.linkedin.com/posts/alice_java-activity-1234567890123456789-abcd", "Hiring Java dev"))
                .isEqualTo(LinkedInContentType.POSTS);
        assertThat(LinkedInPostExtractionUtil.classifyContentType(
                "https://www.linkedin.com/groups/12345678/", "Java Developers India | LinkedIn"))
                .isEqualTo(LinkedInContentType.GROUPS);
        assertThat(LinkedInPostExtractionUtil.extractSourcePostId(null, "https://www.linkedin.com/groups/12345678/"))
                .isEqualTo("12345678");

        var provider = new AuthorizedSearchApiLinkedInProvider("none", "", "", "", "", 5000);
        String q = "(\"Java Developer\") AND Hiring";

        String allQ = provider.buildScopedQuery(q, new LinkedInSearchFilter(null, LinkedInContentType.ALL, null, null, null, null, List.of("India"), null, null));
        assertThat(allQ).contains("site:linkedin.com/posts").contains("site:linkedin.com/jobs/view").contains("site:linkedin.com/groups");

        String jobsQ = provider.buildScopedQuery(q, new LinkedInSearchFilter(null, LinkedInContentType.JOBS, null, null, null, null, List.of("Pune"), null, null));
        assertThat(jobsQ).startsWith("site:linkedin.com/jobs/view ").doesNotContain("site:linkedin.com/groups").contains("Pune");

        String postsQ = provider.buildScopedQuery(q, new LinkedInSearchFilter(null, LinkedInContentType.POSTS, null, null, null, null, List.of("Bangalore"), null, null));
        assertThat(postsQ).contains("site:linkedin.com/posts").doesNotContain("site:linkedin.com/jobs/view").contains("Bangalore");

        String groupsQ = provider.buildScopedQuery(q, new LinkedInSearchFilter(null, LinkedInContentType.GROUPS, null, null, null, null, List.of("India"), null, null));
        assertThat(groupsQ).startsWith("site:linkedin.com/groups ").doesNotContain("site:linkedin.com/jobs/view");
    }

    @Test
    void decodesLinkedInSnowflakeDatesFixesHashtagAuthorAndFiltersStaleDates() {
        // Real Albireo Recruiters activity ID -> 2026-11-12
        assertThat(LinkedInPostExtractionUtil.extractPostedDateFromLinkedInUrl(
                null,
                "https://www.linkedin.com/posts/dhruv-gupta-304987121_java-fullstack-activity-7526653773641986048-O8W0"))
                .isEqualTo(LocalDate.of(2026, 11, 12));

        // Real recent activity ID -> 2026-12-28
        assertThat(LinkedInPostExtractionUtil.extractPostedDateFromLinkedInUrl(
                null,
                "https://www.linkedin.com/posts/priyagupta9034_we-are-hiring-activity-7543191246580760577-8mIa"))
                .isEqualTo(LocalDate.of(2026, 12, 28));

        // Non-snowflake job ID returns null safely
        assertThat(LinkedInPostExtractionUtil.extractPostedDateFromLinkedInUrl(
                "4325367804",
                "https://in.linkedin.com/jobs/view/java-developer-at-evtaar-4325367804"))
                .isNull();

        var provider = new AuthorizedSearchApiLinkedInProvider("none", "", "", "", "", 5000);
        // Hashtag-prefixed title picks author AFTER pipe
        assertThat(provider.extractAuthorFromTitle("#java #fullstack #hiring | Dhruv Gupta"))
                .isEqualTo("Dhruv Gupta");
        assertThat(provider.extractAuthorFromTitle("Priya Nair on LinkedIn: We are hiring"))
                .isEqualTo("Priya Nair");

        var past24h = new LinkedInSearchFilter(null, LinkedInContentType.POSTS, DatePostedFilter.PAST_24H, null, null, null, List.of("India"), null, null);
        assertThat(provider.isWithinDateFilter(LocalDate.now(), past24h)).isTrue();
        assertThat(provider.isWithinDateFilter(LocalDate.now().minusDays(1), past24h)).isTrue();
        assertThat(provider.isWithinDateFilter(LocalDate.now().minusDays(40), past24h)).isFalse();
    }

    @Test
    void classifiesPublicUrlAvailabilityWithoutDroppingInconclusiveResponses() {
        var checker = new LinkedInUrlAvailabilityChecker(true, 2000);
        assertThat(checker.classifyResponse(200, null))
                .isEqualTo(LinkedInUrlAvailabilityChecker.AvailabilityStatus.AVAILABLE);
        assertThat(checker.classifyResponse(302, "https://www.linkedin.com/posts/live-post"))
                .isEqualTo(LinkedInUrlAvailabilityChecker.AvailabilityStatus.AVAILABLE);

        assertThat(checker.classifyResponse(404, null))
                .isEqualTo(LinkedInUrlAvailabilityChecker.AvailabilityStatus.UNAVAILABLE);
        assertThat(checker.classifyResponse(410, null))
                .isEqualTo(LinkedInUrlAvailabilityChecker.AvailabilityStatus.UNAVAILABLE);
        assertThat(checker.classifyResponse(302, "https://www.linkedin.com/signup/cold-join?session_redirect=..."))
                .isEqualTo(LinkedInUrlAvailabilityChecker.AvailabilityStatus.UNAVAILABLE);
        assertThat(checker.classifyResponse(302, "https://www.linkedin.com/login?session_redirect=..."))
                .isEqualTo(LinkedInUrlAvailabilityChecker.AvailabilityStatus.UNAVAILABLE);
        assertThat(checker.classifyResponse(302, "https://www.linkedin.com/authwall"))
                .isEqualTo(LinkedInUrlAvailabilityChecker.AvailabilityStatus.UNAVAILABLE);

        // Rate-limit / bot throttle / 5xx remain UNKNOWN so real posts are not falsely dropped
        assertThat(checker.classifyResponse(429, null))
                .isEqualTo(LinkedInUrlAvailabilityChecker.AvailabilityStatus.UNKNOWN);
        assertThat(checker.classifyResponse(999, null))
                .isEqualTo(LinkedInUrlAvailabilityChecker.AvailabilityStatus.UNKNOWN);
        assertThat(checker.classifyResponse(503, null))
                .isEqualTo(LinkedInUrlAvailabilityChecker.AvailabilityStatus.UNKNOWN);
    }

    @Test
    void stripsTrailingMoreRelevantPostsAndDeduplicatesDoubledEmails() {
        String rawBhavana = """
                Java Backend Developer Job Openings PAN India | Bhavana Bagde posted on the topic | LinkedIn
                # Java Backend Developer Job Openings PAN India
                ## More Relevant Posts
                To view or add a comment, sign in

                We're Hiring: Java Full Stack Development Lead
                Location: Pune (Onsite)
                Experience: 5+ Years
                Share resumes at hrrecruiter@magnify360solutions.comhrrecruiter@magnify360solutions.com
                #Hiring #JavaDeveloper #PuneJobs

                To view or add a comment, sign in

                WE ARE HIRING | JAVA BACKEND DEVELOPERS
                Experience: 7-10+ Years
                Locations: Hyderabad | Bangalore | Chennai | Pune
                preethi.kumar@harjai.com

                To view or add a comment, sign in
                """;

        String cleaned = LinkedInPostExtractionUtil.cleanPrimaryPostContent(rawBhavana);
        assertThat(cleaned).contains("Java Full Stack Development Lead");
        assertThat(cleaned).contains("hrrecruiter@magnify360solutions.com");
        assertThat(cleaned).doesNotContain("hrrecruiter@magnify360solutions.comhrrecruiter@magnify360solutions.com");
        assertThat(cleaned).doesNotContain("preethi.kumar@harjai.com");
        assertThat(cleaned).doesNotContain("WE ARE HIRING | JAVA BACKEND DEVELOPERS");
        assertThat(cleaned).doesNotContain("More Relevant Posts");
        assertThat(LinkedInPostExtractionUtil.extractFirstPublicEmail(cleaned))
                .isEqualTo("hrrecruiter@magnify360solutions.com");

        String rawAlbireo = """
                #java #fullstack #hiring | Dhruv Gupta
                # Dhruv Gupta's Post
                ## More Relevant Posts
                We're hiring! Java Full Stack Developer - Pan India Experience: 3-12 years Send your resume to: Jagmohan@albireorecruiters.in

                  Like   Comment

                  To view or add a comment, sign in
                * Shagun Srivastava
                  + Report this post
                Another completely unrelated post here.
                """;

        String cleanedAlbireo = LinkedInPostExtractionUtil.cleanPrimaryPostContent(rawAlbireo);
        assertThat(cleanedAlbireo).contains("Jagmohan@albireorecruiters.in");
        assertThat(cleanedAlbireo).doesNotContain("Shagun Srivastava");
        assertThat(cleanedAlbireo).doesNotContain("Another completely unrelated post");

        String rawLacento = """
                Angular + SQL Developer Job at Lacento Technologies | Lacento Technologies posted on the topic | LinkedIn
                DM us or send your resume to ranjani@lacentotechnologies.com for Bengaluru/Mumbai roles.
                #CFBR

                Interested | Immediate Joiner | 5 YOE
                """;

        String cleanedLacento = LinkedInPostExtractionUtil.cleanPrimaryPostContent(rawLacento);
        assertThat(cleanedLacento).contains("ranjani@lacentotechnologies.com");
        assertThat(cleanedLacento).doesNotContain("Immediate Joiner");

        var provider = new AuthorizedSearchApiLinkedInProvider("none", "", "", "", "", 5000);
        assertThat(provider.extractAuthorFromTitle(
                "Java Backend Developer Job Openings PAN India | Bhavana Bagde posted on the topic | LinkedIn"))
                .isEqualTo("Bhavana Bagde");
    }
}
