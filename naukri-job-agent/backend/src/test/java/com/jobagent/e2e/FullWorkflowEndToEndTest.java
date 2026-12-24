package com.jobagent.e2e;

import com.jobagent.ai.AiAnalysisGateway;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class FullWorkflowEndToEndTest {

    private static final Path TEMP_ROOT = createTempRoot();

    @DynamicPropertySource
    static void configureTempDirs(DynamicPropertyRegistry registry) {
        registry.add("app.storage.original-resumes-dir", () -> TEMP_ROOT.resolve("original-resumes").toString());
        registry.add("app.storage.generated-resumes-dir", () -> TEMP_ROOT.resolve("generated-resumes").toString());
    }

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AiAnalysisGateway aiAnalysisGateway;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void completeJobApplicationLifecycleEnforcesHumanApprovalEndToEnd() throws Exception {
        when(aiAnalysisGateway.isAvailable()).thenReturn(false);

        // 1. Upload original PDF resume
        byte[] pdfBytes = buildPdf(List.of(
                "Aarav Mehta",
                "aarav.mehta@example.com | +91 9876543210",
                "Technical Skills",
                "Java, Spring Boot, Microservices, React, MySQL, REST API",
                "Professional Experience",
                "Java Full Stack Developer at TechWave (2022 - Present)",
                "Education",
                "B.Tech Computer Science"
        ));
        MockMultipartFile resumeFile = new MockMultipartFile(
                "file", "aarav_resume.pdf", MediaType.APPLICATION_PDF_VALUE, pdfBytes
        );
        MvcResult uploadRes = mockMvc.perform(multipart("/api/resumes/upload").file(resumeFile))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.isOriginal").value(true))
                .andReturn();
        long originalResumeId = readJson(uploadRes).get("id").asLong();

        // 2. Import Naukri job listing
        String jobJson = """
                {
                  "title": "Java Full Stack Developer",
                  "companyName": "Orbit Software",
                  "location": "Pune",
                  "experienceMin": 3,
                  "experienceMax": 5,
                  "salaryMin": 1400000,
                  "salaryMax": 2200000,
                  "jobDescription": "Seeking Java, Spring Boot, Microservices, React, and MySQL developer for REST API services.",
                  "jobUrl": "https://www.naukri.com/job-listings-orbit-software-5566778899",
                  "postedDate": "2026-12-23"
                }
                """;
        MvcResult jobRes = mockMvc.perform(post("/api/jobs/import")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jobJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.externalJobId").value("5566778899"))
                .andReturn();
        long jobId = readJson(jobRes).get("id").asLong();

        // 3. Analyze job against uploaded resume
        MvcResult analysisRes = mockMvc.perform(post("/api/jobs/{id}/analyze", jobId)
                        .param("resumeId", String.valueOf(originalResumeId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recommendation").value("SHORTLIST"))
                .andReturn();
        int matchScore = readJson(analysisRes).get("matchScore").asInt();
        org.assertj.core.api.Assertions.assertThat(matchScore).isGreaterThanOrEqualTo(70);

        // 4. Customize factual ATS resume (original remains intact)
        MvcResult customizeRes = mockMvc.perform(post("/api/resumes/{id}/customize", originalResumeId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "jobId": %d, "outputFormat": "PDF" }
                                """.formatted(jobId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.customizedResume.isOriginal").value(false))
                .andReturn();
        long customizedResumeId = readJson(customizeRes).get("customizedResume").get("id").asLong();

        // 5. Prepare application (PENDING_APPROVAL, NOT submitted)
        MvcResult prepRes = mockMvc.perform(post("/api/applications/prepare")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "jobId": %d,
                                  "resumeId": %d,
                                  "additionalAnswers": {
                                    "Notice Period": "30 days",
                                    "Current CTC": "12 LPA",
                                    "Expected CTC": "18 LPA"
                                  }
                                }
                                """.formatted(jobId, customizedResumeId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.applicationStatus").value("PENDING_APPROVAL"))
                .andExpect(jsonPath("$.missingFields").isEmpty())
                .andReturn();
        long appId = readJson(prepRes).get("id").asLong();

        // 6. Unapproved submit MUST be blocked
        mockMvc.perform(post("/api/applications/{id}/submit", appId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"manualSubmissionReference\": \"SHOULD-BLOCK\"}"))
                .andExpect(status().isConflict());

        // 7. Explicitly approve version 1 for this exact job
        mockMvc.perform(post("/api/applications/{id}/approve", appId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "applicationVersion": 1, "jobId": %d }
                                """.formatted(jobId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.applicationStatus").value("APPROVED"));

        // 8. Record confirmed manual submission
        mockMvc.perform(post("/api/applications/{id}/submit", appId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "applicationVersion": 1, "jobId": %d, "manualSubmissionReference": "E2E-CONF-001" }
                                """.formatted(jobId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.applicationStatus").value("APPLIED"))
                .andExpect(jsonPath("$.submissionReference").value("E2E-CONF-001"));

        // 9. Duplicate submission MUST be blocked
        mockMvc.perform(post("/api/applications/{id}/submit", appId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "applicationVersion": 1, "jobId": %d, "manualSubmissionReference": "E2E-CONF-002" }
                                """.formatted(jobId)))
                .andExpect(status().isConflict());

        // 10. Dashboard summary, CSV export, and audit logs reflect final state
        mockMvc.perform(get("/api/dashboard/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalJobsFound").value(1))
                .andExpect(jsonPath("$.matchingJobs").value(1))
                .andExpect(jsonPath("$.applicationsSubmitted").value(1))
                .andExpect(jsonPath("$.totalResumes").value(2));

        mockMvc.perform(get("/api/applications/export"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("Orbit Software")))
                .andExpect(content().string(containsString("E2E-CONF-001")));

        mockMvc.perform(get("/api/applications/{id}/audit-logs", appId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(5)));
    }

    private JsonNode readJson(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private byte[] buildPdf(List<String> lines) throws IOException {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream stream = new PDPageContentStream(doc, page)) {
                stream.beginText();
                stream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 11);
                stream.setLeading(15f);
                stream.newLineAtOffset(50, 720);
                for (String line : lines) {
                    stream.showText(line);
                    stream.newLine();
                }
                stream.endText();
            }
            doc.save(out);
            return out.toByteArray();
        }
    }

    private static Path createTempRoot() {
        try {
            return Files.createTempDirectory("jobagent-e2e-test-");
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to create temp dir for E2E test", ex);
        }
    }
}
