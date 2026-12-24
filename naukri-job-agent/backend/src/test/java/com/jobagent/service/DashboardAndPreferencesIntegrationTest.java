package com.jobagent.service;

import com.jobagent.entity.Job;
import com.jobagent.entity.JobAnalysis;
import com.jobagent.entity.JobApplication;
import com.jobagent.entity.Resume;
import com.jobagent.entity.User;
import com.jobagent.entity.enums.ApplicationStatus;
import com.jobagent.entity.enums.ApprovalStatus;
import com.jobagent.entity.enums.JobSource;
import com.jobagent.entity.enums.ResumeType;
import com.jobagent.repository.ApplicationRepository;
import com.jobagent.repository.JobAnalysisRepository;
import com.jobagent.repository.JobRepository;
import com.jobagent.repository.ResumeRepository;
import com.jobagent.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class DashboardAndPreferencesIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JobRepository jobRepository;

    @Autowired
    private ResumeRepository resumeRepository;

    @Autowired
    private JobAnalysisRepository analysisRepository;

    @Autowired
    private ApplicationRepository applicationRepository;

    @Autowired
    private UserRepository userRepository;

    @Test
    void dashboardSummaryAndCsvExportReturnAccurateTrackingData() throws Exception {
        User user = userRepository.findByEmail("candidate@local.jobagent").orElseThrow();

        Resume resume = new Resume();
        resume.setUser(user);
        resume.setOriginalFileName("cv.pdf");
        resume.setStoredFilePath("documents/original-resumes/cv.pdf");
        resume.setResumeType(ResumeType.PDF);
        resume.setIsOriginal(true);
        resume = resumeRepository.saveAndFlush(resume);

        Job job = new Job();
        job.setTitle("Java Full Stack Developer");
        job.setCompanyName("=FormulaCorp"); // Tests CSV formula injection neutralization
        job.setLocation("Pune");
        job.setJobDescription("Spring Boot and React");
        job.setSource(JobSource.NAUKRI);
        job = jobRepository.saveAndFlush(job);

        JobAnalysis analysis = new JobAnalysis();
        analysis.setJob(job);
        analysis.setResume(resume);
        analysis.setMatchScore(88);
        analysis.setMatchingSkills(List.of("Java", "Spring Boot"));
        analysis.setMissingSkills(List.of());
        analysis.setExperienceMatch(true);
        analysis.setRecommendation("SHORTLIST");
        analysis.setAnalysisExplanation("Strong match");
        analysisRepository.saveAndFlush(analysis);

        JobApplication app = new JobApplication();
        app.setJob(job);
        app.setResume(resume);
        app.setApplicationStatus(ApplicationStatus.APPLIED);
        app.setApprovalStatus(ApprovalStatus.APPROVED);
        app.setApplicationVersion(1);
        app.setAppliedAt(Instant.now());
        app.setSubmissionReference("REF-2026-01");
        applicationRepository.saveAndFlush(app);

        mockMvc.perform(get("/api/dashboard/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalJobsFound").value(1))
                .andExpect(jsonPath("$.matchingJobs").value(1))
                .andExpect(jsonPath("$.applicationsSubmitted").value(1))
                .andExpect(jsonPath("$.totalResumes").value(1))
                .andExpect(jsonPath("$.minimumMatchScore").value(70));

        mockMvc.perform(get("/api/applications/export"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", containsString("text/csv")))
                .andExpect(content().string(containsString("'=FormulaCorp")))
                .andExpect(content().string(containsString("REF-2026-01")));
    }

    @Test
    void preferencesCanBeReadUpdatedAndValidated() throws Exception {
        mockMvc.perform(get("/api/preferences"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.minimumMatchScore").value(70))
                .andExpect(jsonPath("$.approvalRequired").value(true));

        String validUpdate = """
                {
                  "targetRoles": ["Java Developer", "Backend Engineer"],
                  "skills": ["Java", "Spring Boot", "MySQL"],
                  "preferredLocations": ["Pune", "Remote"],
                  "minimumExperience": 3,
                  "maximumExperience": 6,
                  "minimumMatchScore": 75,
                  "approvalRequired": true
                }
                """;
        mockMvc.perform(put("/api/preferences")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validUpdate))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.minimumMatchScore").value(75))
                .andExpect(jsonPath("$.maximumExperience").value(6));

        String invalidRange = """
                {
                  "targetRoles": ["Java Developer"],
                  "skills": ["Java"],
                  "preferredLocations": ["Remote"],
                  "minimumExperience": 6,
                  "maximumExperience": 2,
                  "minimumMatchScore": 75,
                  "approvalRequired": true
                }
                """;
        mockMvc.perform(put("/api/preferences")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidRange))
                .andExpect(status().isBadRequest());
    }
}
