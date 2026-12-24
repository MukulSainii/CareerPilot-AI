package com.jobagent.service;

import com.jobagent.dto.ResumeParsedData;
import com.jobagent.dto.ResumeResponse;
import com.jobagent.entity.Resume;
import com.jobagent.entity.User;
import com.jobagent.entity.enums.ResumeType;
import com.jobagent.exception.InvalidFileException;
import com.jobagent.exception.ResourceNotFoundException;
import com.jobagent.repository.ResumeRepository;
import com.jobagent.repository.UserRepository;
import com.jobagent.resume.DocxResumeParser;
import com.jobagent.resume.PdfResumeParser;
import com.jobagent.resume.ResumeTextSectionParser;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class ResumeService {

    private static final Logger log = LoggerFactory.getLogger(ResumeService.class);
    private static final String DEFAULT_USER_EMAIL = "candidate@local.jobagent";
    private static final long MAX_FILE_SIZE_BYTES = 5L * 1024L * 1024L;
    private static final byte[] PDF_MAGIC = {'%', 'P', 'D', 'F', '-'};
    private static final byte[] ZIP_MAGIC = {'P', 'K', 0x03, 0x04};

    private final ResumeRepository resumeRepository;
    private final UserRepository userRepository;
    private final PdfResumeParser pdfResumeParser;
    private final DocxResumeParser docxResumeParser;
    private final ResumeTextSectionParser sectionParser;
    private final Path originalResumesDir;

    public ResumeService(
            ResumeRepository resumeRepository,
            UserRepository userRepository,
            PdfResumeParser pdfResumeParser,
            DocxResumeParser docxResumeParser,
            ResumeTextSectionParser sectionParser,
            @Value("${app.storage.original-resumes-dir:../documents/original-resumes}") String originalResumesDir) {
        this.resumeRepository = resumeRepository;
        this.userRepository = userRepository;
        this.pdfResumeParser = pdfResumeParser;
        this.docxResumeParser = docxResumeParser;
        this.sectionParser = sectionParser;
        this.originalResumesDir = Paths.get(originalResumesDir).toAbsolutePath().normalize();
    }

    @Transactional
    public ResumeResponse uploadOriginalResume(MultipartFile file) {
        validateUploadedFile(file);

        String sanitizedFileName = sanitizeFileName(file.getOriginalFilename());
        ResumeType resumeType = detectResumeType(sanitizedFileName, file);
        User user = getDefaultUser();

        ensureStorageDirectoryExists();
        String storedFileName = UUID.randomUUID() + "_" + sanitizedFileName;
        Path targetPath = originalResumesDir.resolve(storedFileName).normalize();

        if (!targetPath.startsWith(originalResumesDir)) {
            throw new InvalidFileException("Invalid target file path.");
        }

        try (InputStream inputStream = file.getInputStream()) {
            Files.copy(inputStream, targetPath, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException ex) {
            log.error("Failed to store uploaded resume {}", sanitizedFileName, ex);
            throw new IllegalStateException("Failed to store uploaded resume file.", ex);
        }

        String extractedText;
        try {
            extractedText = extractTextByType(targetPath, resumeType);
        } catch (RuntimeException ex) {
            deleteQuietly(targetPath);
            throw ex;
        }

        int nextVersion = computeNextVersionNumber(user.getId());

        Resume resume = new Resume();
        resume.setUser(user);
        resume.setOriginalFileName(sanitizedFileName);
        resume.setStoredFilePath(targetPath.toString());
        resume.setExtractedText(extractedText);
        resume.setResumeType(resumeType);
        resume.setIsOriginal(true);
        resume.setVersionNumber(nextVersion);

        Resume saved = resumeRepository.save(resume);
        log.info("Stored original resume id={} version={} type={} name={}",
                saved.getId(), saved.getVersionNumber(), saved.getResumeType(), saved.getOriginalFileName());
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<ResumeResponse> getAllResumes() {
        User user = getDefaultUser();
        return resumeRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ResumeResponse getResumeById(Long id) {
        Resume resume = findResumeOrThrow(id);
        return toResponse(resume);
    }

    @Transactional(readOnly = true)
    public DownloadedResume downloadResume(Long id) {
        Resume resume = findResumeOrThrow(id);
        Path filePath = Paths.get(resume.getStoredFilePath()).toAbsolutePath().normalize();
        Path allowedRoot = originalResumesDir.getParent() != null ? originalResumesDir.getParent() : originalResumesDir;
        if (!filePath.startsWith(allowedRoot) && !filePath.startsWith(originalResumesDir)) {
            throw new InvalidFileException("Access denied for resume file path.");
        }
        if (!Files.exists(filePath) || !Files.isReadable(filePath)) {
            throw new ResourceNotFoundException("Stored resume file not found for resume id=" + id);
        }

        try {
            Resource resource = new UrlResource(filePath.toUri());
            String contentType = resume.getResumeType() == ResumeType.PDF
                    ? "application/pdf"
                    : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            return new DownloadedResume(resource, resume.getOriginalFileName(), contentType);
        } catch (MalformedURLException ex) {
            throw new ResourceNotFoundException("Unable to load resume file for id=" + id);
        }
    }

    public Resume findResumeOrThrow(Long id) {
        return resumeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Resume not found with id: " + id));
    }

    private User getDefaultUser() {
        return userRepository.findByEmail(DEFAULT_USER_EMAIL)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Default user not found. Verify Flyway migration V3 has been applied."));
    }

    private int computeNextVersionNumber(Long userId) {
        return resumeRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .mapToInt(r -> r.getVersionNumber() == null ? 0 : r.getVersionNumber())
                .max()
                .orElse(0) + 1;
    }

    private String extractTextByType(Path path, ResumeType type) {
        return switch (type) {
            case PDF -> pdfResumeParser.extractText(path);
            case DOCX -> docxResumeParser.extractText(path);
        };
    }

    private void validateUploadedFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new InvalidFileException("Please select a non-empty PDF or DOCX resume file.");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new InvalidFileException("File size exceeds the maximum allowed limit of 5 MB.");
        }
        String originalName = file.getOriginalFilename();
        if (originalName == null || originalName.isBlank()) {
            throw new InvalidFileException("Uploaded file must have a valid filename.");
        }
    }

    private String sanitizeFileName(String originalName) {
        String baseName = Paths.get(originalName).getFileName().toString().trim();
        if (baseName.contains("..")) {
            throw new InvalidFileException("Filename contains invalid path characters.");
        }
        return baseName.replaceAll("[^A-Za-z0-9._-]", "_");
    }

    private ResumeType detectResumeType(String fileName, MultipartFile file) {
        String lower = fileName.toLowerCase(Locale.ROOT);
        ResumeType type;
        if (lower.endsWith(".pdf")) {
            type = ResumeType.PDF;
        } else if (lower.endsWith(".docx")) {
            type = ResumeType.DOCX;
        } else {
            throw new InvalidFileException("Unsupported file format. Only PDF and DOCX resumes are allowed.");
        }

        validateMagicBytes(file, type);
        return type;
    }

    private void validateMagicBytes(MultipartFile file, ResumeType expectedType) {
        byte[] expected = expectedType == ResumeType.PDF ? PDF_MAGIC : ZIP_MAGIC;
        try (InputStream is = file.getInputStream()) {
            byte[] header = is.readNBytes(expected.length);
            if (header.length < expected.length) {
                throw new InvalidFileException("Uploaded file is too small to be a valid " + expectedType + " document.");
            }
            for (int i = 0; i < expected.length; i++) {
                if (header[i] != expected[i]) {
                    throw new InvalidFileException("File content does not match the " + expectedType + " format.");
                }
            }
        } catch (IOException ex) {
            throw new InvalidFileException("Unable to inspect uploaded file content.", ex);
        }
    }

    private void ensureStorageDirectoryExists() {
        try {
            Files.createDirectories(originalResumesDir);
        } catch (IOException ex) {
            throw new IllegalStateException("Could not create resume storage directory: " + originalResumesDir, ex);
        }
    }

    private void deleteQuietly(Path path) {
        try {
            Files.deleteIfExists(path);
        } catch (IOException ex) {
            log.warn("Could not clean up invalid resume file {}: {}", path, ex.getMessage());
        }
    }

    private ResumeResponse toResponse(Resume resume) {
        ResumeParsedData parsedData = sectionParser.parse(resume.getExtractedText());
        return new ResumeResponse(
                resume.getId(),
                resume.getOriginalFileName(),
                resume.getResumeType(),
                resume.getIsOriginal(),
                resume.getVersionNumber(),
                resume.getExtractedText(),
                parsedData,
                resume.getCreatedAt()
        );
    }

    public record DownloadedResume(Resource resource, String fileName, String contentType) {
    }
}
