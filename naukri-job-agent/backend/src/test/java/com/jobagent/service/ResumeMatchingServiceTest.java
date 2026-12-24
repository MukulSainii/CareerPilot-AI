package com.jobagent.service;

import com.jobagent.dto.ScoreBreakdown;
import com.jobagent.entity.Job;
import com.jobagent.entity.Resume;
import com.jobagent.entity.UserPreference;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ResumeMatchingServiceTest {

    private final ResumeMatchingService service = new ResumeMatchingService();

    @Test
    void calculatesPerfectWeightedScore40_25_20_10_5() {
        Job job = new Job();
        job.setTitle("Java Full Stack Developer");
        job.setLocation("Remote / Pune");
        job.setExperienceMin(3);
        job.setExperienceMax(5);
        job.setJobDescription("Java, Spring Boot, React, MySQL");

        Resume resume = new Resume();
        resume.setExtractedText("Java, Spring Boot, React, MySQL, B.Tech Computer Engineering");

        UserPreference prefs = defaultPrefs();

        ScoreBreakdown breakdown = service.calculateScore(
                job, resume, prefs,
                List.of("Java", "Spring Boot", "React", "MySQL"),
                List.of(),
                null, null,
                List.of("B.Tech")
        );

        assertThat(breakdown.technicalSkillsScore()).isEqualTo(40);
        assertThat(breakdown.experienceScore()).isEqualTo(25);
        assertThat(breakdown.jobRoleScore()).isEqualTo(20);
        assertThat(breakdown.locationScore()).isEqualTo(10);
        assertThat(breakdown.otherRequirementsScore()).isEqualTo(5);
        assertThat(breakdown.total()).isEqualTo(100);
        assertThat(service.determineRecommendation(100, 70)).isEqualTo("SHORTLIST");
    }

    @Test
    void scoresPartialMatchesAndRecommendationsDeterministically() {
        Job job = new Job();
        job.setTitle("Principal Rust Engineer");
        job.setLocation("London");
        job.setExperienceMin(8);
        job.setExperienceMax(12);
        job.setJobDescription("Rust, Kubernetes, Terraform");

        Resume resume = new Resume();
        resume.setExtractedText("Java, Spring Boot, MySQL");

        UserPreference prefs = defaultPrefs();

        ScoreBreakdown breakdown = service.calculateScore(
                job, resume, prefs,
                List.of("Rust"),
                List.of("Kubernetes", "Terraform"),
                null, null,
                List.of("CNCF Certification")
        );

        assertThat(breakdown.technicalSkillsScore()).isEqualTo(13); // 1/3 of 40 rounded
        assertThat(breakdown.experienceScore()).isEqualTo(0);       // gap = 3 years
        assertThat(breakdown.jobRoleScore()).isEqualTo(0);
        assertThat(breakdown.locationScore()).isEqualTo(0);
        assertThat(breakdown.otherRequirementsScore()).isEqualTo(0);
        assertThat(breakdown.total()).isEqualTo(13);
        assertThat(service.determineRecommendation(13, 70)).isEqualTo("SKIP");
        assertThat(service.determineRecommendation(60, 70)).isEqualTo("CONSIDER");
    }

    private UserPreference defaultPrefs() {
        UserPreference prefs = new UserPreference();
        prefs.setTargetRoles(List.of("Java Developer", "Java Full Stack Developer"));
        prefs.setSkills(List.of("Java", "Spring Boot", "React", "MySQL", "Kafka"));
        prefs.setPreferredLocations(List.of("Pune", "Bangalore", "Remote"));
        prefs.setMinimumExperience(3);
        prefs.setMaximumExperience(5);
        prefs.setMinimumMatchScore(70);
        prefs.setApprovalRequired(true);
        return prefs;
    }
}
