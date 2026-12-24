package com.jobagent.resume;

import com.jobagent.exception.InvalidFileException;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.apache.poi.xwpf.usermodel.XWPFTableCell;
import org.apache.poi.xwpf.usermodel.XWPFTableRow;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;

@Component
public class DocxResumeParser {

    private static final Logger log = LoggerFactory.getLogger(DocxResumeParser.class);

    public String extractText(Path docxPath) {
        StringBuilder builder = new StringBuilder();

        try (InputStream in = Files.newInputStream(docxPath);
             XWPFDocument document = new XWPFDocument(in)) {

            for (XWPFParagraph paragraph : document.getParagraphs()) {
                String text = paragraph.getText();
                if (text != null && !text.isBlank()) {
                    builder.append(text.trim()).append(System.lineSeparator());
                }
            }

            for (XWPFTable table : document.getTables()) {
                for (XWPFTableRow row : table.getRows()) {
                    StringBuilder rowText = new StringBuilder();
                    for (XWPFTableCell cell : row.getTableCells()) {
                        String cellText = cell.getText();
                        if (cellText != null && !cellText.isBlank()) {
                            if (!rowText.isEmpty()) {
                                rowText.append(" | ");
                            }
                            rowText.append(cellText.trim());
                        }
                    }
                    if (!rowText.isEmpty()) {
                        builder.append(rowText).append(System.lineSeparator());
                    }
                }
            }

            return builder.toString().trim();
        } catch (IOException | RuntimeException ex) {
            log.warn("Failed to parse DOCX resume {}: {}", docxPath.getFileName(), ex.getMessage());
            throw new InvalidFileException("Unable to read DOCX file. Ensure it is a valid, uncorrupted DOCX document.", ex);
        }
    }
}
