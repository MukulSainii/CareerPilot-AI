package com.jobagent.resume;

import com.jobagent.entity.enums.ResumeType;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/**
 * Generates clean, ATS-readable PDF and DOCX resume files from customized factual text.
 */
@Component
public class ResumeGenerator {

    private static final float PAGE_MARGIN = 50f;
    private static final float BODY_FONT_SIZE = 10.5f;
    private static final float HEADING_FONT_SIZE = 12f;
    private static final float LEADING = 14.5f;
    private static final int MAX_CHARS_PER_PDF_LINE = 88;

    public Path generate(String content, ResumeType format, Path outputPath) {
        try {
            if (outputPath.getParent() != null) {
                Files.createDirectories(outputPath.getParent());
            }
            if (format == ResumeType.DOCX) {
                generateDocx(content, outputPath);
            } else {
                generatePdf(content, outputPath);
            }
            return outputPath;
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to generate customized " + format + " resume.", ex);
        }
    }

    private void generatePdf(String content, Path outputPath) throws IOException {
        PDType1Font regularFont = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
        PDType1Font boldFont = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);

        List<String> rawLines = content == null ? List.of() : content.lines().toList();
        List<PdfLine> wrappedLines = wrapForPdf(rawLines);

        try (PDDocument document = new PDDocument()) {
            PDPage page = new PDPage(PDRectangle.A4);
            document.addPage(page);

            float startY = page.getMediaBox().getHeight() - PAGE_MARGIN;
            float currentY = startY;
            PDPageContentStream stream = new PDPageContentStream(document, page);
            try {
                stream.beginText();
                stream.newLineAtOffset(PAGE_MARGIN, startY);

                for (PdfLine pdfLine : wrappedLines) {
                    if (currentY - LEADING < PAGE_MARGIN) {
                        stream.endText();
                        stream.close();

                        page = new PDPage(PDRectangle.A4);
                        document.addPage(page);
                        currentY = page.getMediaBox().getHeight() - PAGE_MARGIN;
                        stream = new PDPageContentStream(document, page);
                        stream.beginText();
                        stream.newLineAtOffset(PAGE_MARGIN, currentY);
                    }

                    if (pdfLine.heading()) {
                        stream.setFont(boldFont, HEADING_FONT_SIZE);
                    } else {
                        stream.setFont(regularFont, BODY_FONT_SIZE);
                    }
                    stream.showText(sanitizeForWinAnsi(pdfLine.text()));
                    stream.newLineAtOffset(0, -LEADING);
                    currentY -= LEADING;
                }
                stream.endText();
            } finally {
                stream.close();
            }

            document.save(outputPath.toFile());
        }
    }

    private void generateDocx(String content, Path outputPath) throws IOException {
        try (XWPFDocument document = new XWPFDocument();
             OutputStream out = Files.newOutputStream(outputPath)) {
            List<String> lines = content == null ? List.of() : content.lines().toList();
            for (String line : lines) {
                String trimmed = line.trim();
                XWPFParagraph paragraph = document.createParagraph();
                if (trimmed.isEmpty()) {
                    continue;
                }
                XWPFRun run = paragraph.createRun();
                run.setFontFamily("Calibri");
                if (isHeading(trimmed)) {
                    run.setBold(true);
                    run.setFontSize(12);
                    paragraph.setSpacingBefore(140);
                    paragraph.setSpacingAfter(60);
                } else {
                    run.setFontSize(10);
                    paragraph.setSpacingAfter(40);
                }
                run.setText(trimmed);
            }
            document.write(out);
        }
    }

    private List<PdfLine> wrapForPdf(List<String> rawLines) {
        List<PdfLine> result = new ArrayList<>();
        for (String line : rawLines) {
            String trimmed = line.trim();
            if (trimmed.isEmpty()) {
                result.add(new PdfLine("", false));
                continue;
            }
            boolean heading = isHeading(trimmed);
            if (trimmed.length() <= MAX_CHARS_PER_PDF_LINE) {
                result.add(new PdfLine(trimmed, heading));
                continue;
            }
            String[] words = trimmed.split("\\s+");
            StringBuilder current = new StringBuilder();
            for (String word : words) {
                if (current.length() + word.length() + 1 > MAX_CHARS_PER_PDF_LINE && !current.isEmpty()) {
                    result.add(new PdfLine(current.toString(), heading));
                    current.setLength(0);
                }
                if (!current.isEmpty()) {
                    current.append(' ');
                }
                current.append(word);
            }
            if (!current.isEmpty()) {
                result.add(new PdfLine(current.toString(), heading));
            }
        }
        return result;
    }

    private boolean isHeading(String line) {
        if (line.length() < 3 || line.length() > 40) {
            return false;
        }
        return line.equals(line.toUpperCase()) && line.chars().anyMatch(Character::isLetter);
    }

    private String sanitizeForWinAnsi(String text) {
        StringBuilder sb = new StringBuilder(text.length());
        for (int i = 0; i < text.length(); i++) {
            char ch = text.charAt(i);
            if (ch == '\u2022') {
                sb.append('-');
            } else if (ch >= 32 && ch <= 126) {
                sb.append(ch);
            } else if (ch == '\t') {
                sb.append(' ');
            }
        }
        return sb.toString();
    }

    private record PdfLine(String text, boolean heading) {
    }
}
