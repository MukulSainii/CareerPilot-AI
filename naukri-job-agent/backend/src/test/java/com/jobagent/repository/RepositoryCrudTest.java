package com.jobagent.repository;

import com.jobagent.entity.ApplicationApproval;
import com.jobagent.entity.ApplicationAuditLog;
import com.jobagent.entity.Job;
import com.jobagent.entity.JobAnalysis;
import com.jobagent.entity.JobApplication;
import com.jobagent.entity.Resume;
import com.jobagent.entity.User;
import com.jobagent.entity.UserPreference;
import com.jobagent.entity.enums.ApplicationStatus;
import com.jobagent.entity.enums.ApprovalStatus;
import com.jobagent.entity.enums.JobSource;
import com.jobagent.entity.enums.ResumeType;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class RepositoryCrudTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserPreferenceRepository userPreferenceRepository;

    @Autowired
    private ResumeRepository resumeRepository;

    @Autowired
    private JobRepository jobRepository;

    @Autowired
    private JobAnalysisRepository jobAnalysisRepository;

    @Autowired
    private ApplicationRepository applicationRepository;

    @Autowired
    private ApprovalRepository approvalRepository;

    @Autowired
    private ApplicationAuditLogRepository auditLogRepository;

    @Autowired
    private TestEntityManager entityManager;

    @Test
    void seededDefaultUserAndPreferencesAreLoadedFromFlyway() {
        User defaultUser = userRepository.findByEmail("candidate@local.jobagent")
                .orElseThrow();
        assertThat(defaultUser.getName()).isEqualTo("Default Candidate");

        UserPreference prefs = userPreferenceRepository.findByUserId(defaultUser.getId())
                .orElseThrow();
        assertThat(prefs.getTargetRoles()).containsExactly(
                "Java Developer",
                "Spring Boot Developer",
                "Java Full Stack Developer",
                "Full Stack Developer"
        );
        assertThat(prefs.getSkills()).contains("Java", "Spring Boot", "React", "MySQL", "Kafka");
        assertThat(prefs.getPreferredLocations()).contains("Ahmedabad", "Bangalore", "Pune", "Hyderabad", "Remote");
        assertThat(prefs.getMinimumExperience()).isEqualTo(3);
        assertThat(prefs.getMaximumExperience()).isEqualTo(5);
        assertThat(prefs.getMinimumMatchScore()).isEqualTo(70);
        assertThat(prefs.getApprovalRequired()).isTrue();
    }

    @Test
    void userAndPreferenceCrudWithJsonLists() {
        User user = userRepository.saveAndFlush(new User("Test Engineer", "test.engineer@example.com"));
        assertThat(user.getId()).isNotNull();
        assertThat(user.getCreatedAt()).isNotNull();
        assertThat(user.getUpdatedAt()).isNotNull();

        UserPreference preference = new UserPreference();
        preference.setUser(user);
        preference.setTargetRoles(List.of("Java Developer"));
        preference.setSkills(List.of("Java", "Spring Boot"));
        preference.setPreferredLocations(List.of("Remote"));
        preference.setMinimumExperience(2);
        preference.setMaximumExperience(4);
        preference.setMinimumMatchScore(75);
        preference.setApprovalRequired(true);

        UserPreference savedPref = userPreferenceRepository.saveAndFlush(preference);
        entityManager.clear();
        UserPreference reloadedPref = userPreferenceRepository.findByUserId(user.getId()).orElseThrow();
        assertThat(reloadedPref.getId()).isNotNull();
        assertThat(reloadedPref.getSkills()).containsExactly("Java", "Spring Boot");

        reloadedPref.setSkills(List.of("Java", "Spring Boot", "MySQL"));
        reloadedPref.setMinimumMatchScore(80);
        userPreferenceRepository.saveAndFlush(reloadedPref);
        entityManager.clear();
        UserPreference updatedPref = userPreferenceRepository.findByUserId(user.getId()).orElseThrow();
        assertThat(updatedPref.getSkills()).containsExactly("Java", "Spring Boot", "MySQL");
        assertThat(updatedPref.getMinimumMatchScore()).isEqualTo(80);

        userPreferenceRepository.delete(updatedPref);
        userPreferenceRepository.flush();
        assertThat(userPreferenceRepository.findByUserId(user.getId())).isEmpty();
    }

    @Test
    void fullWorkflowEntitiesPersistAndEnforceUniqueConstraints() {
        User user = userRepository.findByEmail("candidate@local.jobagent").orElseThrow();

        Resume resume = new Resume();
        resume.setUser(user);
        resume.setOriginalFileName("resume_v1.pdf");
        resume.setStoredFilePath("documents/original-resumes/resume_v1.pdf");
        resume.setExtractedText("Java, Spring Boot, Microservices, React, MySQL");
        resume.setResumeType(ResumeType.PDF);
        resume.setIsOriginal(true);
        resume.setVersionNumber(1);
        resume = resumeRepository.saveAndFlush(resume);
        assertThat(resume.getId()).isNotNull();
        assertThat(resumeRepository.findFirstByUserIdAndIsOriginalTrueOrderByCreatedAtDesc(user.getId()))
                .isPresent();

        Job job = createJob("NAUKRI-1001", "Senior Java Developer", "Acme Tech", "Bangalore");
        job = jobRepository.saveAndFlush(job);
        assertThat(job.getId()).isNotNull();
        assertThat(jobRepository.existsBySourceAndExternalJobId(JobSource.NAUKRI, "NAUKRI-1001")).isTrue();

        // Duplicate job prevention via (source, external_job_id) unique constraint
        Job duplicateJob = createJob("NAUKRI-1001", "Duplicate Title", "Acme Tech", "Bangalore");
        assertThatThrownBy(() -> jobRepository.saveAndFlush(duplicateJob))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void jobAnalysisApplicationApprovalAndAuditLogCrud() {
        User user = userRepository.findByEmail("candidate@local.jobagent").orElseThrow();

        Resume resume = new Resume();
        resume.setUser(user);
        resume.setOriginalFileName("candidate.docx");
        resume.setStoredFilePath("documents/original-resumes/candidate.docx");
        resume.setExtractedText("Java 21, Spring Boot, Hibernate, REST API, React");
        resume.setResumeType(ResumeType.DOCX);
        resume.setIsOriginal(true);
        resume.setVersionNumber(1);
        resume = resumeRepository.saveAndFlush(resume);

        Job job = jobRepository.saveAndFlush(
                createJob("NAUKRI-2002", "Java Full Stack Developer", "FinCore Systems", "Pune")
        );

        JobAnalysis analysis = new JobAnalysis();
        analysis.setJob(job);
        analysis.setResume(resume);
        analysis.setMatchScore(82);
        analysis.setMatchingSkills(List.of("Java", "Spring Boot", "React"));
        analysis.setMissingSkills(List.of("Kafka"));
        analysis.setExperienceMatch(true);
        analysis.setRecommendation("SHORTLIST");
        analysis.setAnalysisExplanation("Strong overlap with backend and React skills.");
        analysis = jobAnalysisRepository.saveAndFlush(analysis);

        assertThat(analysis.getId()).isNotNull();
        assertThat(jobAnalysisRepository.findByJobIdAndResumeId(job.getId(), resume.getId())).isPresent();
        assertThat(jobAnalysisRepository.countByMatchScoreGreaterThanEqual(70)).isEqualTo(1L);

        // Application
        JobApplication application = new JobApplication();
        application.setJob(job);
        application.setResume(resume);
        application.setApplicationStatus(ApplicationStatus.PENDING_APPROVAL);
        application.setApprovalStatus(ApprovalStatus.PENDING);
        application.setApplicationVersion(1);
        application = applicationRepository.saveAndFlush(application);

        assertThat(application.getId()).isNotNull();
        assertThat(application.getVersion()).isEqualTo(0L);
        assertThat(applicationRepository.countByApprovalStatus(ApprovalStatus.PENDING)).isEqualTo(1L);

        // Approval tied to application version 1
        ApplicationApproval approval = new ApplicationApproval();
        approval.setApplication(application);
        approval.setApprovalStatus(ApprovalStatus.APPROVED);
        approval.setApprovedAt(Instant.now());
        approval.setApplicationVersion(application.getApplicationVersion());
        approval = approvalRepository.saveAndFlush(approval);

        assertThat(approvalRepository.findByApplicationIdAndApplicationVersionAndApprovalStatus(
                application.getId(), 1, ApprovalStatus.APPROVED
        )).isPresent();

        // Update application status & verify optimistic lock version increments
        application.setApprovalStatus(ApprovalStatus.APPROVED);
        application.setApplicationStatus(ApplicationStatus.APPROVED);
        application = applicationRepository.saveAndFlush(application);
        assertThat(application.getVersion()).isEqualTo(1L);

        // Audit logs
        auditLogRepository.saveAndFlush(new ApplicationAuditLog(application, "CREATED", "Application prepared"));
        auditLogRepository.saveAndFlush(new ApplicationAuditLog(application, "APPROVED", "User approved version 1"));

        List<ApplicationAuditLog> logs = auditLogRepository.findByApplicationIdOrderByCreatedAtAsc(application.getId());
        assertThat(logs).hasSize(2);
        assertThat(logs).extracting(ApplicationAuditLog::getAction)
                .containsExactly("CREATED", "APPROVED");
    }

    @Test
    void duplicateApplicationForSameJobIsRejectedByDatabase() {
        User user = userRepository.findByEmail("candidate@local.jobagent").orElseThrow();

        Resume resume = new Resume();
        resume.setUser(user);
        resume.setOriginalFileName("cv.pdf");
        resume.setStoredFilePath("documents/original-resumes/cv.pdf");
        resume.setResumeType(ResumeType.PDF);
        resume.setIsOriginal(true);
        resume = resumeRepository.saveAndFlush(resume);

        Job job = jobRepository.saveAndFlush(
                createJob("NAUKRI-3003", "Spring Boot Engineer", "CloudWorks", "Hyderabad")
        );

        JobApplication first = new JobApplication();
        first.setJob(job);
        first.setResume(resume);
        first.setApplicationStatus(ApplicationStatus.DISCOVERED);
        first.setApprovalStatus(ApprovalStatus.PENDING);
        applicationRepository.saveAndFlush(first);

        JobApplication second = new JobApplication();
        second.setJob(job);
        second.setResume(resume);
        second.setApplicationStatus(ApplicationStatus.DISCOVERED);
        second.setApprovalStatus(ApprovalStatus.PENDING);

        assertThatThrownBy(() -> applicationRepository.saveAndFlush(second))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    private Job createJob(String externalId, String title, String company, String location) {
        Job job = new Job();
        job.setExternalJobId(externalId);
        job.setTitle(title);
        job.setCompanyName(company);
        job.setLocation(location);
        job.setExperienceMin(3);
        job.setExperienceMax(5);
        job.setSalaryMin(new BigDecimal("1000000.00"));
        job.setSalaryMax(new BigDecimal("1800000.00"));
        job.setJobDescription("Build scalable Java Spring Boot microservices and React UIs.");
        job.setJobUrl("https://www.naukri.com/job-listings-" + externalId.toLowerCase());
        job.setPostedDate(LocalDate.of(2026, 12, 20));
        job.setSource(JobSource.NAUKRI);
        return job;
    }
}
