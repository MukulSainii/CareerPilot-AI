package com.jobagent.service;

import com.jobagent.entity.Job;
import com.jobagent.entity.Resume;
import com.jobagent.entity.User;
import com.jobagent.entity.enums.JobSource;
import com.jobagent.entity.enums.ResumeType;
import com.jobagent.repository.ApplicationAuditLogRepository;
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
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ApplicationPreparationIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JobRepository jobRepository;

    @Autowired
    private ResumeRepository resumeRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ApplicationAuditLogRepository auditLogRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void prepareApplicationFillsVerifiedFactsDetectsMissingFieldsAndNeverSubmits() throws Exception {
        Job job = createJob();
        Resume resume = createResume();

        String payload = """
                {
                  "jobId": %d,
                  "resumeId": %d,
                  "screeningQuestions": ["Willing to relocate?"],
                  "additionalAnswers": { "Notice Period": "30 days" }
                }
                """.formatted(job.getId(), resume.getId());

        MvcResult result = mockMvc.perform(post("/api/applications/prepare")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.applicationStatus").value("PENDING_APPROVAL"))
                .andExpect(jsonPath("$.approvalStatus").value("PENDING"))
                .andExpect(jsonPath("$.applicationVersion").value(1))
                .andExpect(jsonPath("$.appliedAt").doesNotExist())
                .andExpect(jsonPath("$.preparedFields['Full Name']").value("Rahul Sharma"))
                .andExpect(jsonPath("$.preparedFields['Email']").value("rahul@example.com"))
                .andExpect(jsonPath("$.preparedFields['Phone']").value("+91 9876543210"))
                .andExpect(jsonPath("$.preparedFields['Notice Period']").value("30 days"))
                .andExpect(jsonPath("$.missingFields").value(
                        org.hamcrest.Matchers.hasItems("Current CTC", "Expected CTC", "Willing to relocate?")
                ))
                .andReturn();

        JsonNode created = objectMapper.readTree(result.getResponse().getContentAsString());
        long appId = created.get("id").asLong();

        mockMvc.perform(get("/api/applications/pending"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        // Re-preparing increments application_version and keeps PENDING_APPROVAL
        String updatedPayload = """
                {
                  "jobId": %d,
                  "resumeId": %d,
                  "screeningQuestions": ["Willing to relocate?"],
                  "additionalAnswers": {
                    "Notice Period": "30 days",
                    "Current CTC": "12 LPA",
                    "Expected CTC": "18 LPA",
                    "Willing to relocate?": "Yes"
                  }
                }
                """.formatted(job.getId(), resume.getId());

        mockMvc.perform(post("/api/applications/prepare")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updatedPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.applicationVersion").value(2))
                .andExpect(jsonPath("$.applicationStatus").value("PENDING_APPROVAL"))
                .andExpect(jsonPath("$.missingFields").isEmpty());

        assertThat(auditLogRepository.findByApplicationIdOrderByCreatedAtAsc(appId)).hasSize(2);
    }

    @Test
    void savedProfileAnswersAutoFillFutureJobOpeningsAutomatically() throws Exception {
        Job firstJob = createJob("Java Developer One", "NAUKRI-AUTOFILL-1");
        Job secondJob = createJob("Java Developer Two", "NAUKRI-AUTOFILL-2");
        Resume resume = createResume();

        // User answers missing fields ONCE on the first job opening
        String firstPayload = """
                {
                  "jobId": %d,
                  "resumeId": %d,
                  "screeningQuestions": ["Willing to relocate?"],
                  "additionalAnswers": {
                    "Notice Period": "15 days",
                    "Current CTC": "14 LPA",
                    "Expected CTC": "20 LPA",
                    "Willing to relocate?": "Yes"
                  }
                }
                """.formatted(firstJob.getId(), resume.getId());
        mockMvc.perform(post("/api/applications/prepare")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(firstPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.missingFields").isEmpty());

        // Preparing a DIFFERENT job opening with NO additionalAnswers auto-fills all of them!
        String secondPayload = """
                {
                  "jobId": %d,
                  "resumeId": %d,
                  "screeningQuestions": ["Willing to relocate?"]
                }
                """.formatted(secondJob.getId(), resume.getId());
        mockMvc.perform(post("/api/applications/prepare")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(secondPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.missingFields").isEmpty())
                .andExpect(jsonPath("$.preparedFields['Notice Period']").value("15 days"))
                .andExpect(jsonPath("$.preparedFields['Current CTC']").value("14 LPA"))
                .andExpect(jsonPath("$.preparedFields['Expected CTC']").value("20 LPA"))
                .andExpect(jsonPath("$.preparedFields['Willing to relocate?']").value("Yes"));

        // Also exposed under GET /api/preferences
        mockMvc.perform(get("/api/preferences"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.savedProfileAnswers['Notice Period']").value("15 days"))
                .andExpect(jsonPath("$.savedProfileAnswers['Current CTC']").value("14 LPA"))
                .andExpect(jsonPath("$.savedProfileAnswers['Expected CTC']").value("20 LPA"));
    }

    private Job createJob() {
        return createJob("Java Full Stack Developer", "11112222");
    }

    private Job createJob(String title, String extId) {
        Job job = new Job();
        job.setExternalJobId(extId);
        job.setTitle(title);
        job.setCompanyName("CloudPeak");
        job.setLocation("Pune");
        job.setExperienceMin(3);
        job.setExperienceMax(5);
        job.setJobDescription("Spring Boot, React, MySQL");
        job.setJobUrl("https://www.naukri.com/job-listings-cloudpeak-" + extId.toLowerCase());
        job.setSource(JobSource.NAUKRI);
        return jobRepository.saveAndFlush(job);
    }

    private Resume createResume() {
        User user = userRepository.findByEmail("candidate@local.jobagent").orElseThrow();
        Resume resume = new Resume();
        resume.setUser(user);
        resume.setOriginalFileName("rahul_resume.pdf");
        resume.setStoredFilePath("documents/original-resumes/rahul_resume.pdf");
        resume.setExtractedText("Rahul Sharma\nrahul@example.com | +91 9876543210\nSkills\nJava, Spring Boot, React");
        resume.setResumeType(ResumeType.PDF);
        resume.setIsOriginal(true);
        resume.setVersionNumber(1);
        return resumeRepository.saveAndFlush(resume);
    }
}
