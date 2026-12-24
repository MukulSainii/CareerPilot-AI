package com.jobagent.resume;

import com.jobagent.exception.InvalidFileException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Path;

@Component
public class PdfResumeParser {

    private static final Logger log = LoggerFactory.getLogger(PdfResumeParser.class);

    public String extractText(Path pdfPath) {
        try (PDDocument document = Loader.loadPDF(pdfPath.toFile())) {
            if (document.isEncrypted()) {
                throw new InvalidFileException("Encrypted PDF resumes cannot be parsed. Please upload an unlocked PDF.");
            }
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            String text = stripper.getText(document);
            return text == null ? "" : text.trim();
        } catch (InvalidFileException ex) {
            throw ex;
        } catch (IOException ex) {
            log.warn("Failed to parse PDF resume {}: {}", pdfPath.getFileName(), ex.getMessage());
            throw new InvalidFileException("Unable to read PDF file. Ensure it is a valid, uncorrupted PDF.", ex);
        }
    }
}
