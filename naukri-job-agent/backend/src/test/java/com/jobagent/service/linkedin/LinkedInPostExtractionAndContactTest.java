package com.jobagent.service.linkedin;

import com.jobagent.entity.enums.WorkMode;
import com.jobagent.util.LinkedInPostExtractionUtil;
import org.junit.jupiter.api.Test;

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
}
