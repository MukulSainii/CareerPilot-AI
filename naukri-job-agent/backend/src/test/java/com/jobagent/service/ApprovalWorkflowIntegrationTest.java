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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ApprovalWorkflowIntegrationTest {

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
    void cannotSubmitWithoutExplicitApproval() throws Exception {
        Job job = createJob("Job A", "NAUKRI-A");
        Resume resume = createResume();
        long appId = prepareApp(job.getId(), resume.getId());

        mockMvc.perform(post("/api/applications/{id}/submit", appId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"manualSubmissionReference\": \"REF-123\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("explicit human approval")));
    }

    @Test
    void rejectedApplicationCannotBeSubmitted() throws Exception {
        Job job = createJob("Job B", "NAUKRI-B");
        Resume resume = createResume();
        long appId = prepareApp(job.getId(), resume.getId());

        mockMvc.perform(post("/api/applications/{id}/reject", appId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "applicationVersion": 1, "jobId": %d, "reason": "Role mismatch" }
                                """.formatted(job.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.applicationStatus").value("REJECTED"))
                .andExpect(jsonPath("$.approvalStatus").value("REJECTED"));

        mockMvc.perform(post("/api/applications/{id}/submit", appId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"manualSubmissionReference\": \"REF-REJECTED\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Rejected")));
    }

    @Test
    void approvalForOneJobCannotAuthorizeAnotherJobAndRePrepareInvalidatesApproval() throws Exception {
        Job jobA = createJob("Job One", "NAUKRI-ONE");
        Job jobB = createJob("Job Two", "NAUKRI-TWO");
        Resume resume = createResume();
        long appAId = prepareApp(jobA.getId(), resume.getId());

        // Cross-job approval rejected
        mockMvc.perform(post("/api/applications/{id}/approve", appAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "applicationVersion": 1, "jobId": %d }
                                """.formatted(jobB.getId())))
                .andExpect(status().isConflict());

        // Legitimate approval for Job A v1
        mockMvc.perform(post("/api/applications/{id}/approve", appAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "applicationVersion": 1, "jobId": %d }
                                """.formatted(jobA.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.applicationStatus").value("APPROVED"));

        // Cross-job submit rejected even when approved
        mockMvc.perform(post("/api/applications/{id}/submit", appAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "applicationVersion": 1, "jobId": %d, "manualSubmissionReference": "REF-X" }
                                """.formatted(jobB.getId())))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Cross-job")));

        // Re-preparing increments to v2 and invalidates v1 approval
        prepareApp(jobA.getId(), resume.getId());
        mockMvc.perform(post("/api/applications/{id}/submit", appAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "applicationVersion": 2, "jobId": %d, "manualSubmissionReference": "REF-V2" }
                                """.formatted(jobA.getId())))
                .andExpect(status().isConflict());
    }

    @Test
    void approvesSubmitsOnceAndBlocksDuplicateSubmission() throws Exception {
        Job job = createJob("Java Developer", "NAUKRI-DUP");
        Resume resume = createResume();
        long appId = prepareApp(job.getId(), resume.getId());

        mockMvc.perform(post("/api/applications/{id}/approve", appId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "applicationVersion": 1, "jobId": %d }
                                """.formatted(job.getId())))
                .andExpect(status().isOk());

        // Without manual confirmation reference when browser disabled, stays APPROVED (not falsely APPLIED)
        mockMvc.perform(post("/api/applications/{id}/submit", appId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("manual")));

        // With manual confirmation reference, records APPLIED
        mockMvc.perform(post("/api/applications/{id}/submit", appId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "applicationVersion": 1, "jobId": %d, "manualSubmissionReference": "NAUKRI-CONF-991" }
                                """.formatted(job.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.applicationStatus").value("APPLIED"))
                .andExpect(jsonPath("$.submissionReference").value("NAUKRI-CONF-991"))
                .andExpect(jsonPath("$.appliedAt").exists());

        // Duplicate submission blocked
        mockMvc.perform(post("/api/applications/{id}/submit", appId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "applicationVersion": 1, "jobId": %d, "manualSubmissionReference": "NAUKRI-CONF-992" }
                                """.formatted(job.getId())))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Duplicate submission")));

        // Audit logs recorded full history
        mockMvc.perform(get("/api/applications/{id}/audit-logs", appId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(4)));
    }

    @Test
    void batchPrepareFillMissingAndBatchApproveEnforcePerApplicationVersionBinding() throws Exception {
        Job job1 = createJob("Batch Java 1", "NAUKRI-BATCH-1");
        Job job2 = createJob("Batch Java 2", "NAUKRI-BATCH-2");
        Resume resume = createResume();

        // 1. Batch prepare both jobs
        MvcResult batchPrep = mockMvc.perform(post("/api/applications/batch-prepare")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "jobIds": [%d, %d], "resumeId": %d }
                                """.formatted(job1.getId(), job2.getId(), resume.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.succeededCount").value(2))
                .andReturn();

        var apps = objectMapper.readTree(batchPrep.getResponse().getContentAsString()).get("applications");
        long app1Id = apps.get(0).get("id").asLong();
        long app2Id = apps.get(1).get("id").asLong();

        // 2. Fill missing details ONCE across all pending jobs (increments version to v2)
        mockMvc.perform(post("/api/applications/fill-missing")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "Notice Period": "30 days",
                                  "Current CTC": "12 LPA",
                                  "Expected CTC": "18 LPA"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.succeededCount").value(2))
                .andExpect(jsonPath("$.applications[0].preparedFields['Notice Period']").value("30 days"))
                .andExpect(jsonPath("$.applications[0].preparedFields['Current CTC']").value("12 LPA"))
                .andExpect(jsonPath("$.applications[0].preparedFields['Expected CTC']").value("18 LPA"))
                .andExpect(jsonPath("$.applications[1].preparedFields['Notice Period']").value("30 days"));

        // 3. Batch approve: app1 matches current v2 (approved), app2 supplies stale v1 (safely skipped!)
        mockMvc.perform(post("/api/applications/batch-approve")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "targets": [
                                    { "applicationId": %d, "jobId": %d, "applicationVersion": 2 },
                                    { "applicationId": %d, "jobId": %d, "applicationVersion": 1 }
                                  ],
                                  "reason": "Reviewed batch queue"
                                }
                                """.formatted(app1Id, job1.getId(), app2Id, job2.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.succeededCount").value(1))
                .andExpect(jsonPath("$.skippedCount").value(1));
    }

    private long prepareApp(Long jobId, Long resumeId) throws Exception {
        String payload = """
                { "jobId": %d, "resumeId": %d }
                """.formatted(jobId, resumeId);
        MvcResult result = mockMvc.perform(post("/api/applications/prepare")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private Job createJob(String title, String extId) {
        Job job = new Job();
        job.setExternalJobId(extId);
        job.setTitle(title);
        job.setCompanyName("SafeCorp");
        job.setLocation("Pune");
        job.setJobDescription("Java Spring Boot");
        job.setSource(JobSource.NAUKRI);
        return jobRepository.saveAndFlush(job);
    }

    private Resume createResume() {
        User user = userRepository.findByEmail("candidate@local.jobagent").orElseThrow();
        Resume resume = new Resume();
        resume.setUser(user);
        resume.setOriginalFileName("cv.pdf");
        resume.setStoredFilePath("documents/original-resumes/cv.pdf");
        resume.setExtractedText("Rahul Sharma\nrahul@example.com\nJava, Spring Boot");
        resume.setResumeType(ResumeType.PDF);
        resume.setIsOriginal(true);
        resume.setVersionNumber(1);
        return resumeRepository.saveAndFlush(resume);
    }
}
