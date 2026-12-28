package com.jobagent.service;

import com.jobagent.entity.Job;
import com.jobagent.entity.Resume;
import com.jobagent.entity.User;
import com.jobagent.entity.enums.JobSource;
import com.jobagent.entity.enums.ResumeType;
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
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ApplicationTrackingIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JobRepository jobRepository;

    @Autowired
    private ResumeRepository resumeRepository;

    @Autowired
    private UserRepository userRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void separatesAiManualAndAppliedQueuesAndTracksStatusHistory() throws Exception {
        Resume resume = createResume();
        Job aiJob = createJob("Senior Java Developer", "Acme Tech", "https://www.naukri.com/job-listings-acme-101");
        Job manualJob = createJob("Platform Engineer", "GlobalCorp", "https://careers.globalcorp.com/jobs/202");

        // Prepare AI job (with custom screening question -> RECRUITER_QUESTIONS)
        MvcResult aiPrep = mockMvc.perform(post("/api/applications/prepare")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "jobId": %d,
                                  "resumeId": %d,
                                  "screeningQuestions": ["Willing to work hybrid?"]
                                }
                                """.formatted(aiJob.getId(), resume.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.applicationType").value("RECRUITER_QUESTIONS"))
                .andReturn();
        long aiAppId = readId(aiPrep);

        // Prepare external URL job -> automatically EXTERNAL_WEBSITE
        MvcResult manualPrep = mockMvc.perform(post("/api/applications/prepare")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "jobId": %d, "resumeId": %d }
                                """.formatted(manualJob.getId(), resume.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.applicationType").value("EXTERNAL_WEBSITE"))
                .andExpect(jsonPath("$.companyCareerUrl").value("https://careers.globalcorp.com/jobs/202"))
                .andReturn();
        long manualAppId = readId(manualPrep);

        // Queues are strictly separated
        mockMvc.perform(get("/api/applications/ai-queue"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(aiAppId));
        mockMvc.perform(get("/api/applications/manual-queue"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(manualAppId));
        mockMvc.perform(get("/api/applications/applied"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // Cannot update tracking status before job is APPLIED
        mockMvc.perform(patch("/api/applications/{id}/tracking-status", aiAppId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "trackingStatus": "SHORTLISTED" }
                                """))
                .andExpect(status().isConflict());

        // Approve & submit AI job -> moves from ai-queue to applied
        mockMvc.perform(post("/api/applications/{id}/approve", aiAppId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "applicationVersion": 1, "jobId": %d }
                                """.formatted(aiJob.getId())))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/applications/{id}/submit", aiAppId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "applicationVersion": 1,
                                  "jobId": %d,
                                  "manualSubmissionReference": "AI-VERIFIED-101",
                                  "applicationMethod": "AI_AGENT"
                                }
                                """.formatted(aiJob.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.applicationStatus").value("APPLIED"))
                .andExpect(jsonPath("$.trackingStatus").value("APPLIED"))
                .andExpect(jsonPath("$.applicationMethod").value("AI_AGENT"))
                .andExpect(jsonPath("$.appliedAt").exists());

        // Verify removed from ai-queue and present in applied
        mockMvc.perform(get("/api/applications/ai-queue"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/applications/applied"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(aiAppId));

        // Update tracking status multiple times — history preserves EVERY transition
        mockMvc.perform(patch("/api/applications/{id}/tracking-status", aiAppId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "trackingStatus": "APPLICATION_VIEWED", "notes": "Viewed on Naukri" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trackingStatus").value("APPLICATION_VIEWED"));

        mockMvc.perform(patch("/api/applications/{id}/tracking-status", aiAppId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "trackingStatus": "SHORTLISTED", "notes": "Recruiter shortlisted profile" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trackingStatus").value("SHORTLISTED"));

        mockMvc.perform(get("/api/applications/{id}/status-history", aiAppId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[0].newStatus").value("APPLIED"))
                .andExpect(jsonPath("$[0].updatedBy").value("AI Agent"))
                .andExpect(jsonPath("$[1].previousStatus").value("APPLIED"))
                .andExpect(jsonPath("$[1].newStatus").value("APPLICATION_VIEWED"))
                .andExpect(jsonPath("$[1].updatedBy").value("User"))
                .andExpect(jsonPath("$[2].previousStatus").value("APPLICATION_VIEWED"))
                .andExpect(jsonPath("$[2].newStatus").value("SHORTLISTED"))
                .andExpect(jsonPath("$[2].notes").value("Recruiter shortlisted profile"));

        // Confirm manual submission requires confirmed=true
        mockMvc.perform(post("/api/applications/{id}/confirm-manual", manualAppId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "confirmed": false }
                                """))
                .andExpect(status().isBadRequest());

        // Confirm manual external submission -> moves from manual-queue to applied
        mockMvc.perform(post("/api/applications/{id}/confirm-manual", manualAppId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "confirmed": true,
                                  "submissionReference": "GLOBAL-202",
                                  "notes": "Submitted directly on GlobalCorp portal"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.applicationStatus").value("APPLIED"))
                .andExpect(jsonPath("$.applicationMethod").value("MANUAL"))
                .andExpect(jsonPath("$.trackingStatus").value("APPLIED"));

        mockMvc.perform(get("/api/applications/manual-queue"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // Duplicate manual confirmation blocked
        mockMvc.perform(post("/api/applications/{id}/confirm-manual", manualAppId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "confirmed": true }
                                """))
                .andExpect(status().isConflict());

        // Filtering applied jobs works by search, type, tracking status, and date
        String today = LocalDate.now().toString();
        mockMvc.perform(get("/api/applications/applied")
                        .param("search", "Acme")
                        .param("applicationType", "RECRUITER_QUESTIONS")
                        .param("trackingStatus", "SHORTLISTED")
                        .param("fromDate", today)
                        .param("toDate", today))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].companyName").value("Acme Tech"));

        // Dashboard statistics reflect exact database records
        mockMvc.perform(get("/api/dashboard/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalJobsFound").value(2))
                .andExpect(jsonPath("$.pendingAiApplications").value(0))
                .andExpect(jsonPath("$.manualApplicationsPending").value(0))
                .andExpect(jsonPath("$.successfullyApplied").value(2))
                .andExpect(jsonPath("$.trackingShortlisted").value(1))
                .andExpect(jsonPath("$.interviewsScheduled").value(0))
                .andExpect(jsonPath("$.offersReceived").value(0))
                .andExpect(jsonPath("$.trackingRejected").value(0));

        // Cannot change application type after job is APPLIED
        mockMvc.perform(patch("/api/applications/{id}/application-type", aiAppId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "applicationType": "EXTERNAL_WEBSITE" }
                                """))
                .andExpect(status().isConflict());
    }

    @Test
    void applyAllSkipsExternalAndAlreadyAppliedAndNeverFalselyMarksApplied() throws Exception {
        Resume resume = createResume();
        Job aiJob = createJob("Backend Engineer", "SafeTech", "https://www.naukri.com/job-listings-safe-301");
        Job extJob = createJob("Cloud Architect", "ExtCorp", "https://jobs.extcorp.io/302");

        MvcResult aiPrep = mockMvc.perform(post("/api/applications/prepare")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "jobId": %d, "resumeId": %d }
                                """.formatted(aiJob.getId(), resume.getId())))
                .andExpect(status().isCreated())
                .andReturn();
        long aiAppId = readId(aiPrep);

        mockMvc.perform(post("/api/applications/prepare")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "jobId": %d, "resumeId": %d }
                                """.formatted(extJob.getId(), resume.getId())))
                .andExpect(status().isCreated());

        // Approve the AI job
        mockMvc.perform(post("/api/applications/{id}/approve", aiAppId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "applicationVersion": 1, "jobId": %d }
                                """.formatted(aiJob.getId())))
                .andExpect(status().isOk());

        // Apply all safely skips external and does NOT falsely mark unverified AI submission as APPLIED
        mockMvc.perform(post("/api/applications/apply-all"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.processedCount").value(1))
                .andExpect(jsonPath("$.appliedCount").value(0))
                .andExpect(jsonPath("$.needsAttentionCount").value(1))
                .andExpect(jsonPath("$.skippedExternalCount").value(1));

        mockMvc.perform(get("/api/applications/applied"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/applications/ai-queue"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/applications/manual-queue"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
    }

    private long readId(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private Job createJob(String title, String company, String url) {
        Job job = new Job();
        job.setTitle(title);
        job.setCompanyName(company);
        job.setLocation("Bengaluru");
        job.setExperienceMin(2);
        job.setExperienceMax(5);
        job.setSalaryMin(BigDecimal.valueOf(1200000));
        job.setSalaryMax(BigDecimal.valueOf(2000000));
        job.setJobDescription("Spring Boot microservices role at " + company);
        job.setJobUrl(url);
        job.setSource(JobSource.NAUKRI);
        return jobRepository.saveAndFlush(job);
    }

    private Resume createResume() {
        User user = userRepository.findByEmail("candidate@local.jobagent").orElseThrow();
        Resume resume = new Resume();
        resume.setUser(user);
        resume.setOriginalFileName("resume.pdf");
        resume.setStoredFilePath("documents/original-resumes/resume.pdf");
        resume.setExtractedText("Aarav Mehta\naarav@example.com\n+91 9876543210\nJava, Spring Boot");
        resume.setResumeType(ResumeType.PDF);
        resume.setIsOriginal(true);
        resume.setVersionNumber(1);
        return resumeRepository.saveAndFlush(resume);
    }
}
