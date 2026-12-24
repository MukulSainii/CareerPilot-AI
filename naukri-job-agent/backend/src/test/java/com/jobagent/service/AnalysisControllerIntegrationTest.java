package com.jobagent.service;

import com.jobagent.ai.AiAnalysisGateway;
import com.jobagent.ai.AiJobExtraction;
import com.jobagent.entity.Job;
import com.jobagent.entity.Resume;
import com.jobagent.entity.User;
import com.jobagent.entity.enums.JobSource;
import com.jobagent.entity.enums.ResumeType;
import com.jobagent.exception.AiProcessingException;
import com.jobagent.repository.JobRepository;
import com.jobagent.repository.ResumeRepository;
import com.jobagent.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AnalysisControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JobRepository jobRepository;

    @Autowired
    private ResumeRepository resumeRepository;

    @Autowired
    private UserRepository userRepository;

    @MockitoBean
    private AiAnalysisGateway aiAnalysisGateway;

    @Test
    void analyzeJobWithMockedSpringAiPersistsScoreAndBreakdown() throws Exception {
        Job job = createSampleJob();
        Resume resume = createSampleResume("Java, Spring Boot, Microservices, React, MySQL");

        when(aiAnalysisGateway.isAvailable()).thenReturn(true);
        when(aiAnalysisGateway.analyzeJob(any(), any())).thenReturn(new AiJobExtraction(
                List.of("Java", "Spring Boot", "React", "Kafka"),
                List.of("MySQL"),
                List.of("Develop APIs"),
                3, 5,
                "Java Full Stack Developer",
                "Pune",
                List.of("Java", "Spring Boot", "React"),
                List.of("Kafka"),
                List.of(),
                "Strong Java and React alignment; Kafka experience not found in resume."
        ));

        mockMvc.perform(post("/api/jobs/{id}/analyze", job.getId())
                        .param("resumeId", resume.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.analysisSource").value("SPRING_AI"))
                .andExpect(jsonPath("$.matchScore").value(90))
                .andExpect(jsonPath("$.experienceMatch").value(true))
                .andExpect(jsonPath("$.recommendation").value("SHORTLIST"))
                .andExpect(jsonPath("$.matchingSkills.length()").value(3))
                .andExpect(jsonPath("$.missingSkills[0]").value("Kafka"))
                .andExpect(jsonPath("$.scoreBreakdown.technicalSkillsScore").value(30))
                .andExpect(jsonPath("$.scoreBreakdown.experienceScore").value(25))
                .andExpect(jsonPath("$.scoreBreakdown.jobRoleScore").value(20))
                .andExpect(jsonPath("$.scoreBreakdown.locationScore").value(10))
                .andExpect(jsonPath("$.scoreBreakdown.otherRequirementsScore").value(5));

        mockMvc.perform(get("/api/jobs/{id}/analysis", job.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.matchScore").value(90));

        mockMvc.perform(get("/api/analyses"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void analyzeJobFallsBackSafelyWhenAiResponseInvalid() throws Exception {
        Job job = createSampleJob();
        Resume resume = createSampleResume("Java, Spring Boot, React");

        when(aiAnalysisGateway.isAvailable()).thenReturn(true);
        when(aiAnalysisGateway.analyzeJob(any(), any()))
                .thenThrow(new AiProcessingException("AI returned invalid JSON."));

        mockMvc.perform(post("/api/jobs/{id}/analyze", job.getId())
                        .param("resumeId", resume.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.analysisSource").value("DETERMINISTIC_FALLBACK"))
                .andExpect(jsonPath("$.matchScore").isNumber())
                .andExpect(jsonPath("$.explanation").value(org.hamcrest.Matchers.containsString("invalid JSON")));
    }

    @Test
    void analyzeJobWithoutUploadedResumeReturnsNotFound() throws Exception {
        Job job = createSampleJob();

        mockMvc.perform(post("/api/jobs/{id}/analyze", job.getId()))
                .andExpect(status().isNotFound());
    }

    private Job createSampleJob() {
        Job job = new Job();
        job.setTitle("Java Full Stack Developer");
        job.setCompanyName("Acme Tech");
        job.setLocation("Pune");
        job.setExperienceMin(3);
        job.setExperienceMax(5);
        job.setJobDescription("Looking for Java, Spring Boot, React, and Kafka skills.");
        job.setSource(JobSource.MANUAL_TEXT);
        return jobRepository.saveAndFlush(job);
    }

    private Resume createSampleResume(String extractedText) {
        User user = userRepository.findByEmail("candidate@local.jobagent").orElseThrow();
        Resume resume = new Resume();
        resume.setUser(user);
        resume.setOriginalFileName("sample.pdf");
        resume.setStoredFilePath("documents/original-resumes/sample.pdf");
        resume.setExtractedText(extractedText);
        resume.setResumeType(ResumeType.PDF);
        resume.setIsOriginal(true);
        resume.setVersionNumber(1);
        return resumeRepository.saveAndFlush(resume);
    }
}
