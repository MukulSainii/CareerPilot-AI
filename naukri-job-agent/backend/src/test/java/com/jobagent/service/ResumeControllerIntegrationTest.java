package com.jobagent.service;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.apache.poi.xwpf.usermodel.XWPFTableRow;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ResumeControllerIntegrationTest {

    private static final Path TEMP_STORAGE = createTempStorageDir();

    @DynamicPropertySource
    static void overrideStorageDir(DynamicPropertyRegistry registry) {
        registry.add("app.storage.original-resumes-dir", TEMP_STORAGE::toString);
    }

    @Autowired
    private MockMvc mockMvc;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void uploadPdfResumeExtractsStructuredDataAndSupportsDownload() throws Exception {
        byte[] pdfBytes = createSamplePdf(List.of(
                "Rahul Sharma",
                "rahul.sharma@example.com | +91 9876543210",
                "Technical Skills",
                "Java, Spring Boot, Microservices, React, MySQL",
                "Professional Experience",
                "Java Full Stack Developer at TechNova (2022 - Present)",
                "Projects",
                "Job Application Portal using Spring Boot and React",
                "Education",
                "B.Tech in Computer Engineering"
        ));

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "rahul_resume.pdf",
                MediaType.APPLICATION_PDF_VALUE,
                pdfBytes
        );

        MvcResult uploadResult = mockMvc.perform(multipart("/api/resumes/upload").file(file))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.originalFileName").value("rahul_resume.pdf"))
                .andExpect(jsonPath("$.resumeType").value("PDF"))
                .andExpect(jsonPath("$.isOriginal").value(true))
                .andExpect(jsonPath("$.versionNumber").value(1))
                .andExpect(jsonPath("$.parsedData.name").value("Rahul Sharma"))
                .andExpect(jsonPath("$.parsedData.email").value("rahul.sharma@example.com"))
                .andExpect(jsonPath("$.parsedData.phone").value("+91 9876543210"))
                .andExpect(jsonPath("$.parsedData.technicalSkills[0]").value("Java"))
                .andExpect(jsonPath("$.parsedData.certifications").isEmpty())
                .andReturn();

        JsonNode created = objectMapper.readTree(uploadResult.getResponse().getContentAsString());
        long resumeId = created.get("id").asLong();

        mockMvc.perform(get("/api/resumes/{id}", resumeId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(resumeId))
                .andExpect(jsonPath("$.parsedData.education[0]").value("B.Tech in Computer Engineering"));

        MvcResult downloadResult = mockMvc.perform(get("/api/resumes/{id}/download", resumeId))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", MediaType.APPLICATION_PDF_VALUE))
                .andReturn();

        // Confirm original PDF bytes were preserved without modification
        assertThat(downloadResult.getResponse().getContentAsByteArray()).isEqualTo(pdfBytes);
    }

    @Test
    void uploadDocxResumeExtractsParagraphsTablesAndIncrementsVersion() throws Exception {
        byte[] docxBytes = createSampleDocx();

        MockMultipartFile firstFile = new MockMultipartFile(
                "file",
                "resume_v1.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                docxBytes
        );
        MockMultipartFile secondFile = new MockMultipartFile(
                "file",
                "resume_v2.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                docxBytes
        );

        mockMvc.perform(multipart("/api/resumes/upload").file(firstFile))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.versionNumber").value(1))
                .andExpect(jsonPath("$.resumeType").value("DOCX"))
                .andExpect(jsonPath("$.parsedData.name").value("Priya Patel"))
                .andExpect(jsonPath("$.parsedData.email").value("priya.patel@example.com"))
                .andExpect(jsonPath("$.parsedData.certifications[0]").value("AWS Certified Developer"));

        mockMvc.perform(multipart("/api/resumes/upload").file(secondFile))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.versionNumber").value(2));

        mockMvc.perform(get("/api/resumes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void rejectsUnsupportedExtensionFakePdfAndEmptyFile() throws Exception {
        MockMultipartFile txtFile = new MockMultipartFile(
                "file", "notes.txt", MediaType.TEXT_PLAIN_VALUE, "hello".getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/resumes/upload").file(txtFile))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").exists());

        MockMultipartFile fakePdf = new MockMultipartFile(
                "file", "fake.pdf", MediaType.APPLICATION_PDF_VALUE, "not a pdf".getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/resumes/upload").file(fakePdf))
                .andExpect(status().isBadRequest());

        MockMultipartFile emptyFile = new MockMultipartFile(
                "file", "empty.pdf", MediaType.APPLICATION_PDF_VALUE, new byte[0]
        );
        mockMvc.perform(multipart("/api/resumes/upload").file(emptyFile))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getMissingResumeReturnsNotFound() throws Exception {
        mockMvc.perform(get("/api/resumes/999999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    private byte[] createSamplePdf(List<String> lines) throws IOException {
        try (PDDocument document = new PDDocument();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            document.addPage(page);
            PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

            try (PDPageContentStream content = new PDPageContentStream(document, page)) {
                content.beginText();
                content.setFont(font, 11);
                content.setLeading(15f);
                content.newLineAtOffset(50, 720);
                for (String line : lines) {
                    content.showText(line);
                    content.newLine();
                }
                content.endText();
            }
            document.save(out);
            return out.toByteArray();
        }
    }

    private byte[] createSampleDocx() throws IOException {
        try (XWPFDocument document = new XWPFDocument();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            addParagraph(document, "Priya Patel");
            addParagraph(document, "priya.patel@example.com");
            addParagraph(document, "Skills");
            XWPFTable table = document.createTable(1, 2);
            XWPFTableRow row = table.getRow(0);
            row.getCell(0).setText("Java, Spring Boot");
            row.getCell(1).setText("Hibernate, Kafka");
            addParagraph(document, "Certifications");
            addParagraph(document, "AWS Certified Developer");

            document.write(out);
            return out.toByteArray();
        }
    }

    private void addParagraph(XWPFDocument document, String text) {
        XWPFParagraph paragraph = document.createParagraph();
        paragraph.createRun().setText(text);
    }

    private static Path createTempStorageDir() {
        try {
            return Files.createTempDirectory("jobagent-resume-test-");
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to create temp dir for resume tests", ex);
        }
    }
}
