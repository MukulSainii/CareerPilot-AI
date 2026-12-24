package com.jobagent.service;

import com.jobagent.ai.AiAnalysisGateway;
import com.jobagent.entity.Job;
import com.jobagent.entity.JobAnalysis;
import com.jobagent.entity.Resume;
import com.jobagent.entity.User;
import com.jobagent.entity.enums.JobSource;
import com.jobagent.entity.enums.ResumeType;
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
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ResumeCustomizationIntegrationTest {

    private static final Path TEMP_ROOT = createTempRoot();
    private static final Path TEMP_ORIGINAL = TEMP_ROOT.resolve("original-resumes");
    private static final Path TEMP_GENERATED = TEMP_ROOT.resolve("generated-resumes");

    @DynamicPropertySource
    static void overrideStorageDirs(DynamicPropertyRegistry registry) {
        registry.add("app.storage.original-resumes-dir", TEMP_ORIGINAL::toString);
        registry.add("app.storage.generated-resumes-dir", TEMP_GENERATED::toString);
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ResumeRepository resumeRepository;

    @Autowired
    private JobRepository jobRepository;

    @Autowired
    private JobAnalysisRepository jobAnalysisRepository;

    @Autowired
    private UserRepository userRepository;

    @MockitoBean
    private AiAnalysisGateway aiAnalysisGateway;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void customizeGeneratesSeparatePdfAndDocxWhilePreservingOriginal() throws Exception {
        when(aiAnalysisGateway.isAvailable()).thenReturn(false);

        Resume original = createOriginalResume();
        Job job = createJob("Java Full Stack Developer", "Acme Tech", "Pune");
        saveAnalysis(job, original, 85, List.of("Spring Boot", "React"), List.of("Kafka"));

        String pdfPayload = """
                { "jobId": %d, "outputFormat": "PDF" }
                """.formatted(job.getId());

        MvcResult pdfResult = mockMvc.perform(post("/api/resumes/{id}/customize", original.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(pdfPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.customizationSource").value("DETERMINISTIC_ATS"))
                .andExpect(jsonPath("$.matchScore").value(85))
                .andExpect(jsonPath("$.originalResume.isOriginal").value(true))
                .andExpect(jsonPath("$.customizedResume.isOriginal").value(false))
                .andExpect(jsonPath("$.customizedResume.resumeType").value("PDF"))
                .andExpect(jsonPath("$.customizedResume.parsedData.technicalSkills[0]").value("Spring Boot"))
                .andReturn();

        JsonNode pdfJson = objectMapper.readTree(pdfResult.getResponse().getContentAsString());
        long pdfResumeId = pdfJson.get("customizedResume").get("id").asLong();

        // Confirm generated PDF file is downloadable and starts with %PDF-
        MvcResult dlPdf = mockMvc.perform(get("/api/resumes/{id}/download", pdfResumeId))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(dlPdf.getResponse().getContentAsByteArray()).startsWith('%', 'P', 'D', 'F', '-');

        // Generate DOCX version too
        String docxPayload = """
                { "jobId": %d, "outputFormat": "DOCX" }
                """.formatted(job.getId());

        MvcResult docxResult = mockMvc.perform(post("/api/resumes/{id}/customize", original.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(docxPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.customizedResume.resumeType").value("DOCX"))
                .andReturn();

        JsonNode docxJson = objectMapper.readTree(docxResult.getResponse().getContentAsString());
        long docxResumeId = docxJson.get("customizedResume").get("id").asLong();

        MvcResult dlDocx = mockMvc.perform(get("/api/resumes/{id}/download", docxResumeId))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(dlDocx.getResponse().getContentAsByteArray()).startsWith('P', 'K');

        // Confirm original resume record remained unmodified
        Resume reloadedOriginal = resumeRepository.findById(original.getId()).orElseThrow();
        assertThat(reloadedOriginal.getIsOriginal()).isTrue();
        assertThat(reloadedOriginal.getOriginalFileName()).isEqualTo("original_cv.pdf");
    }

    @Test
    void rejectsCustomizationWhenJobMatchScoreBelowThreshold() throws Exception {
        Resume original = createOriginalResume();
        Job job = createJob("Rust Systems Engineer", "LowMatch Corp", "London");
        saveAnalysis(job, original, 40, List.of(), List.of("Rust", "Kubernetes"));

        String payload = """
                { "jobId": %d, "outputFormat": "PDF" }
                """.formatted(job.getId());

        mockMvc.perform(post("/api/resumes/{id}/customize", original.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("40%")));
    }

    private Resume createOriginalResume() {
        User user = userRepository.findByEmail("candidate@local.jobagent").orElseThrow();
        Resume resume = new Resume();
        resume.setUser(user);
        resume.setOriginalFileName("original_cv.pdf");
        resume.setStoredFilePath(TEMP_ORIGINAL.resolve("original_cv.pdf").toString());
        resume.setExtractedText("""
                Rahul Sharma
                rahul@example.com | +91 9876543210
                Technical Skills
                HTML, CSS, Spring Boot, React, MySQL
                Professional Experience
                Java Developer at TechNova (2022 - Present)
                Projects
                Job Agent Platform using Spring Boot and React
                Education
                B.Tech Computer Engineering
                """);
        resume.setResumeType(ResumeType.PDF);
        resume.setIsOriginal(true);
        resume.setVersionNumber(1);
        return resumeRepository.saveAndFlush(resume);
    }

    private Job createJob(String title, String company, String location) {
        Job job = new Job();
        job.setTitle(title);
        job.setCompanyName(company);
        job.setLocation(location);
        job.setExperienceMin(3);
        job.setExperienceMax(5);
        job.setJobDescription("Spring Boot, React, and Kafka skills required.");
        job.setSource(JobSource.MANUAL_TEXT);
        return jobRepository.saveAndFlush(job);
    }

    private void saveAnalysis(Job job, Resume resume, int score, List<String> matching, List<String> missing) {
        JobAnalysis analysis = new JobAnalysis();
        analysis.setJob(job);
        analysis.setResume(resume);
        analysis.setMatchScore(score);
        analysis.setMatchingSkills(matching);
        analysis.setMissingSkills(missing);
        analysis.setExperienceMatch(score >= 70);
        analysis.setRecommendation(score >= 70 ? "SHORTLIST" : "SKIP");
        analysis.setAnalysisExplanation("Test analysis");
        jobAnalysisRepository.saveAndFlush(analysis);
    }

    private static Path createTempRoot() {
        try {
            return Files.createTempDirectory("jobagent-customize-test-");
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to create temp root", ex);
        }
    }
}
