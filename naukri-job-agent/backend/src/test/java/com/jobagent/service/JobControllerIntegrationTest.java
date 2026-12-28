package com.jobagent.service;

import com.jobagent.browser.BrowserAutomationService;
import com.jobagent.browser.BrowserAutomationService.BrowserSearchResult;
import com.jobagent.dto.JobImportRequest;
import com.jobagent.entity.Job;
import com.jobagent.entity.JobApplication;
import com.jobagent.entity.Resume;
import com.jobagent.entity.User;
import com.jobagent.entity.enums.ApplicationStatus;
import com.jobagent.entity.enums.ApprovalStatus;
import com.jobagent.entity.enums.JobSource;
import com.jobagent.entity.enums.ResumeType;
import com.jobagent.repository.ApplicationRepository;
import com.jobagent.repository.JobRepository;
import com.jobagent.repository.ResumeRepository;
import com.jobagent.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class JobControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JobRepository jobRepository;

    @Autowired
    private ApplicationRepository applicationRepository;

    @Autowired
    private ResumeRepository resumeRepository;

    @Autowired
    private UserRepository userRepository;

    @MockitoBean
    private BrowserAutomationService browserAutomationService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void importJobPersistsExtractsNaukriIdAndConfiguredSkills() throws Exception {
        String payload = """
                {
                  "title": "Java Full Stack Developer",
                  "companyName": "Acme Cloud Tech",
                  "location": "Pune",
                  "experienceMin": 3,
                  "experienceMax": 5,
                  "salaryMin": 1200000,
                  "salaryMax": 2000000,
                  "jobDescription": "Looking for Java, Spring Boot, Microservices, React, and MySQL experience with REST API design.",
                  "jobUrl": "https://www.naukri.com/job-listings-java-full-stack-developer-acme-1234567890",
                  "postedDate": "2026-12-22"
                }
                """;

        MvcResult result = mockMvc.perform(post("/api/jobs/import")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.source").value("NAUKRI"))
                .andExpect(jsonPath("$.externalJobId").value("1234567890"))
                .andExpect(jsonPath("$.extractedSkills").isArray())
                .andExpect(jsonPath("$.extractedSkills[0]").value("Java"))
                .andReturn();

        JsonNode created = objectMapper.readTree(result.getResponse().getContentAsString());
        long jobId = created.get("id").asLong();

        mockMvc.perform(get("/api/jobs/{id}", jobId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.companyName").value("Acme Cloud Tech"));

        mockMvc.perform(get("/api/jobs")
                        .param("location", "pune")
                        .param("experience", "4"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        // Duplicate import returns 409 Conflict
        mockMvc.perform(post("/api/jobs/import")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict());
    }

    @Test
    void importRejectsInvalidUrlAndExperienceRange() throws Exception {
        String invalidUrlPayload = """
                {
                  "title": "Backend Engineer",
                  "companyName": "BadUrl Corp",
                  "jobDescription": "Java Spring Boot",
                  "jobUrl": "javascript:alert(1)"
                }
                """;
        mockMvc.perform(post("/api/jobs/import")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidUrlPayload))
                .andExpect(status().isBadRequest());

        String invalidRangePayload = """
                {
                  "title": "Backend Engineer",
                  "companyName": "Range Corp",
                  "experienceMin": 6,
                  "experienceMax": 3,
                  "jobDescription": "Java Spring Boot"
                }
                """;
        mockMvc.perform(post("/api/jobs/import")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidRangePayload))
                .andExpect(status().isBadRequest());
    }

    @Test
    void searchReturnsManualFallbackWhenBrowserDisabled() throws Exception {
        when(browserAutomationService.isEnabled()).thenReturn(false);
        when(browserAutomationService.searchJobs(any())).thenReturn(new BrowserSearchResult(
                true,
                "Automated browser search is disabled. Use manual import.",
                List.of()
        ));

        String searchPayload = """
                {
                  "title": "Java Developer",
                  "location": "Ahmedabad",
                  "experienceYears": 4
                }
                """;

        mockMvc.perform(post("/api/jobs/search")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(searchPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mode").value("MANUAL_FALLBACK"))
                .andExpect(jsonPath("$.manualFallbackRequired").value(true))
                .andExpect(jsonPath("$.savedCount").value(0));
    }

    @Test
    void searchSavesDiscoveredJobsAndSkipsDuplicates() throws Exception {
        when(browserAutomationService.isEnabled()).thenReturn(true);

        JobImportRequest first = new JobImportRequest(
                "9876543210", "Spring Boot Developer", "FinTech Labs", "Bangalore",
                3, 5, new BigDecimal("1400000"), new BigDecimal("2200000"),
                "Java, Spring Boot, Kafka, MySQL microservices",
                "https://www.naukri.com/job-listings-spring-boot-9876543210",
                LocalDate.of(2026, 12, 23), JobSource.NAUKRI
        );
        JobImportRequest duplicate = new JobImportRequest(
                "9876543210", "Spring Boot Developer", "FinTech Labs", "Bangalore",
                3, 5, null, null,
                "Java duplicate listing",
                "https://www.naukri.com/job-listings-spring-boot-9876543210",
                null, JobSource.NAUKRI
        );

        when(browserAutomationService.searchJobs(any())).thenReturn(new BrowserSearchResult(
                false,
                "Discovered 2 listings.",
                List.of(first, duplicate)
        ));

        String searchPayload = """
                {
                  "title": "Spring Boot Developer",
                  "location": "Bangalore",
                  "experienceYears": 4
                }
                """;

        mockMvc.perform(post("/api/jobs/search")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(searchPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mode").value("PLAYWRIGHT_PERMITTED"))
                .andExpect(jsonPath("$.discoveredCount").value(2))
                .andExpect(jsonPath("$.savedCount").value(1))
                .andExpect(jsonPath("$.duplicateCount").value(1));
    }

    @Test
    void searchFiltersOutJobsWithoutJavaKeywordInDescriptionOrSkills() throws Exception {
        when(browserAutomationService.isEnabled()).thenReturn(true);

        JobImportRequest javaInDescription = new JobImportRequest(
                "1111111111", "Backend Engineer", "DescJava Corp", "Pune",
                3, 5, null, null,
                "Building scalable microservices using Java 17 and Spring Boot.",
                "https://www.naukri.com/job-listings-backend-1111111111",
                LocalDate.of(2026, 12, 24), JobSource.NAUKRI
        );
        JobImportRequest javaInSkillsOnly = new JobImportRequest(
                "2222222222", "Software Engineer", "SkillJava Corp", "Bangalore",
                2, 5, null, null,
                "Build cloud-native backend APIs.\nSkills: Spring Boot, Java, AWS, MySQL",
                "https://www.naukri.com/job-listings-swe-2222222222",
                LocalDate.of(2026, 12, 24), JobSource.NAUKRI
        );
        JobImportRequest javascriptOnly = new JobImportRequest(
                "3333333333", "Full Stack Developer", "JsOnly Corp", "Remote",
                3, 5, null, null,
                "Frontend and backend using JavaScript, React, and Node.js.\nSkills: JavaScript, React",
                "https://www.naukri.com/job-listings-js-3333333333",
                LocalDate.of(2026, 12, 24), JobSource.NAUKRI
        );

        when(browserAutomationService.searchJobs(any())).thenReturn(new BrowserSearchResult(
                false,
                "Discovered 3 listings.",
                List.of(javaInDescription, javaInSkillsOnly, javascriptOnly)
        ));

        String searchPayload = """
                {
                  "title": "Software Engineer",
                  "location": "Pune",
                  "experienceYears": 4
                }
                """;

        mockMvc.perform(post("/api/jobs/search")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(searchPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.discoveredCount").value(3))
                .andExpect(jsonPath("$.savedCount").value(2))
                .andExpect(jsonPath("$.duplicateCount").value(0))
                .andExpect(jsonPath("$.savedJobs[0].companyName").value("DescJava Corp"))
                .andExpect(jsonPath("$.savedJobs[1].companyName").value("SkillJava Corp"));
    }

    @Test
    void importDoesNotExtractJavaSkillFromJavaScriptOnlyDescription() throws Exception {
        String payload = """
                {
                  "title": "Frontend Developer",
                  "companyName": "UI Corp",
                  "location": "Remote",
                  "jobDescription": "Expert in JavaScript and React web applications.",
                  "jobUrl": "https://example.com/frontend-dev"
                }
                """;

        mockMvc.perform(post("/api/jobs/import")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.extractedSkills.length()").value(2))
                .andExpect(jsonPath("$.extractedSkills[0]").value("React"))
                .andExpect(jsonPath("$.extractedSkills[1]").value("JavaScript"));
    }

    @Test
    void deletesUnappliedJobsSingleAndBatchWhileProtectingAppliedJobs() throws Exception {
        User user = userRepository.findByEmail("candidate@local.jobagent").orElseThrow();
        Resume resume = new Resume();
        resume.setUser(user);
        resume.setOriginalFileName("cv.pdf");
        resume.setStoredFilePath("documents/original-resumes/cv.pdf");
        resume.setResumeType(ResumeType.PDF);
        resume.setIsOriginal(true);
        resume = resumeRepository.saveAndFlush(resume);

        Job plainJob = createSimpleJob("Plain Job", "DelCorp");
        Job pendingDraftJob = createSimpleJob("Pending Draft Job", "DelCorp");
        Job appliedJob = createSimpleJob("Applied Job", "KeepCorp");

        JobApplication pendingApp = new JobApplication();
        pendingApp.setJob(pendingDraftJob);
        pendingApp.setResume(resume);
        pendingApp.setApplicationStatus(ApplicationStatus.PENDING_APPROVAL);
        pendingApp.setApprovalStatus(ApprovalStatus.PENDING);
        applicationRepository.saveAndFlush(pendingApp);

        JobApplication appliedApp = new JobApplication();
        appliedApp.setJob(appliedJob);
        appliedApp.setResume(resume);
        appliedApp.setApplicationStatus(ApplicationStatus.APPLIED);
        appliedApp.setApprovalStatus(ApprovalStatus.APPROVED);
        applicationRepository.saveAndFlush(appliedApp);

        // Single delete removes plain job cleanly
        mockMvc.perform(delete("/api/jobs/{id}", plainJob.getId()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/jobs/{id}", plainJob.getId()))
                .andExpect(status().isNotFound());

        // Single delete blocks already-applied job
        mockMvc.perform(delete("/api/jobs/{id}", appliedJob.getId()))
                .andExpect(status().isConflict());

        // Batch delete removes non-applied draft job and skips applied job
        mockMvc.perform(post("/api/jobs/batch-delete")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "jobIds": [%d, %d] }
                                """.formatted(pendingDraftJob.getId(), appliedJob.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.requestedCount").value(2))
                .andExpect(jsonPath("$.deletedCount").value(1))
                .andExpect(jsonPath("$.skippedCount").value(1))
                .andExpect(jsonPath("$.deletedIds[0]").value(pendingDraftJob.getId()));

        mockMvc.perform(get("/api/jobs/{id}", appliedJob.getId()))
                .andExpect(status().isOk());
    }

    private Job createSimpleJob(String title, String company) {
        Job job = new Job();
        job.setTitle(title);
        job.setCompanyName(company);
        job.setLocation("Pune");
        job.setJobDescription("Java Spring Boot developer");
        job.setSource(JobSource.NAUKRI);
        return jobRepository.saveAndFlush(job);
    }
}
