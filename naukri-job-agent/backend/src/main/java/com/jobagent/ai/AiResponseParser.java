package com.jobagent.ai;

import com.jobagent.dto.HiringPostAnalysisResponse;
import com.jobagent.dto.HiringPostAnalysisResponse.ExtractedPosition;
import com.jobagent.dto.HiringPostAnalysisResponse.ExtractedRecruiter;
import com.jobagent.entity.enums.WorkMode;
import com.jobagent.exception.AiProcessingException;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Strictly validates raw LLM JSON output before it can be used for scoring or persistence.
 * Never trusts raw AI-generated JSON without schema and range validation.
 */
@Component
public class AiResponseParser {

    private static final int MAX_LIST_ITEMS = 50;
    private static final int MAX_TEXT_LENGTH = 4000;

    private final ObjectMapper objectMapper = new ObjectMapper();

    public AiJobExtraction parseJobAnalysis(String rawResponse) {
        if (rawResponse == null || rawResponse.isBlank()) {
            throw new AiProcessingException("AI returned an empty response.");
        }

        String cleaned = stripMarkdownFences(rawResponse.trim());
        JsonNode root;
        try {
            root = objectMapper.readTree(cleaned);
        } catch (JacksonException ex) {
            throw new AiProcessingException("AI returned invalid JSON that could not be parsed.", ex);
        }

        if (root == null || !root.isObject()) {
            throw new AiProcessingException("AI response must be a JSON object.");
        }

        List<String> mandatorySkills = readValidatedStringList(root, "mandatorySkills");
        List<String> optionalSkills = readValidatedStringList(root, "optionalSkills");
        List<String> responsibilities = readValidatedStringList(root, "responsibilities");
        List<String> matchingSkills = readValidatedStringList(root, "matchingSkills");
        List<String> missingSkills = readValidatedStringList(root, "missingSkills");
        List<String> otherRequirements = readValidatedStringList(root, "otherRequirements");

        Integer minExp = readNullableExperience(root, "requiredMinExperience");
        Integer maxExp = readNullableExperience(root, "requiredMaxExperience");
        if (minExp != null && maxExp != null && maxExp < minExp) {
            throw new AiProcessingException("AI returned an invalid experience range (max < min).");
        }

        String jobRoleSummary = readBoundedString(root, "jobRoleSummary");
        String locationRequirement = readBoundedString(root, "locationRequirement");
        String explanation = readBoundedString(root, "explanation");

        if (explanation == null || explanation.isBlank()) {
            throw new AiProcessingException("AI response is missing the required 'explanation' field.");
        }

        return new AiJobExtraction(
                mandatorySkills,
                optionalSkills,
                responsibilities,
                minExp,
                maxExp,
                jobRoleSummary,
                locationRequirement,
                matchingSkills,
                missingSkills,
                otherRequirements,
                explanation
        );
    }

    public HiringPostAnalysisResponse parseHiringPostAnalysis(Long hiringPostId, String rawResponse) {
        if (rawResponse == null || rawResponse.isBlank()) {
            throw new AiProcessingException("AI returned an empty hiring post analysis response.");
        }

        String cleaned = stripMarkdownFences(rawResponse.trim());
        JsonNode root;
        try {
            root = objectMapper.readTree(cleaned);
        } catch (JacksonException ex) {
            throw new AiProcessingException("AI returned invalid JSON for hiring post analysis.", ex);
        }
        if (root == null || !root.isObject()) {
            throw new AiProcessingException("AI hiring post analysis must be a JSON object.");
        }

        JsonNode genuineNode = root.get("genuineHiringOpportunity");
        boolean genuine = genuineNode != null && genuineNode.isBoolean() && genuineNode.asBoolean();
        String summary = readBoundedString(root, "hiringSummary");
        if (summary == null || summary.isBlank()) {
            throw new AiProcessingException("AI hiring post analysis is missing 'hiringSummary'.");
        }

        List<ExtractedPosition> positions = new ArrayList<>();
        JsonNode positionsNode = root.get("positions");
        if (positionsNode != null && !positionsNode.isNull()) {
            if (!positionsNode.isArray()) {
                throw new AiProcessingException("AI field 'positions' must be a JSON array.");
            }
            for (JsonNode pos : positionsNode) {
                if (!pos.isObject()) {
                    continue;
                }
                String title = readBoundedString(pos, "jobTitle");
                if (title == null || title.isBlank()) {
                    continue;
                }
                Integer minExp = readNullableExperience(pos, "requiredMinExperience");
                Integer maxExp = readNullableExperience(pos, "requiredMaxExperience");
                if (minExp != null && maxExp != null && maxExp < minExp) {
                    throw new AiProcessingException("AI returned invalid experience range for position '" + title + "'.");
                }
                positions.add(new ExtractedPosition(
                        title,
                        readBoundedString(pos, "companyName"),
                        readBoundedString(pos, "location"),
                        minExp,
                        maxExp,
                        readBoundedString(pos, "employmentType"),
                        parseWorkMode(readBoundedString(pos, "workMode")),
                        readBoundedString(pos, "salaryText"),
                        readValidatedStringList(pos, "requiredSkills"),
                        readBoundedString(pos, "summary"),
                        readNullableConfidence(pos, "confidence")
                ));
                if (positions.size() >= 15) {
                    break;
                }
            }
        }

        ExtractedRecruiter recruiter = null;
        JsonNode recNode = root.get("recruiter");
        if (recNode != null && recNode.isObject()) {
            recruiter = new ExtractedRecruiter(
                    readBoundedString(recNode, "name"),
                    readBoundedString(recNode, "designation"),
                    readBoundedString(recNode, "companyName"),
                    readBoundedString(recNode, "linkedinProfileUrl"),
                    readBoundedString(recNode, "email"),
                    readBoundedString(recNode, "phone")
            );
        }

        List<String> missingInfo = readValidatedStringList(root, "missingOrAmbiguousInfo");
        Map<String, Double> confidenceScores = new LinkedHashMap<>();
        JsonNode confNode = root.get("confidenceScores");
        if (confNode != null && confNode.isObject()) {
            for (var entry : confNode.properties()) {
                JsonNode val = entry.getValue();
                if (val != null && val.isNumber()) {
                    double score = val.asDouble();
                    if (score >= 0.0 && score <= 1.0) {
                        confidenceScores.put(entry.getKey(), Math.round(score * 100.0) / 100.0);
                    }
                }
            }
        }

        return new HiringPostAnalysisResponse(
                hiringPostId,
                genuine,
                "SPRING_AI",
                summary,
                positions,
                recruiter,
                missingInfo,
                confidenceScores,
                Instant.now()
        );
    }

    private WorkMode parseWorkMode(String value) {
        if (value == null || value.isBlank()) {
            return WorkMode.UNKNOWN;
        }
        String norm = value.trim().toUpperCase(Locale.ROOT).replace('-', '_').replace(' ', '_');
        return switch (norm) {
            case "REMOTE", "WFH", "WORK_FROM_HOME" -> WorkMode.REMOTE;
            case "HYBRID" -> WorkMode.HYBRID;
            case "ON_SITE", "ONSITE", "WFO", "OFFICE" -> WorkMode.ON_SITE;
            default -> WorkMode.UNKNOWN;
        };
    }

    private Double readNullableConfidence(JsonNode root, String fieldName) {
        JsonNode node = root.get(fieldName);
        if (node == null || node.isNull() || !node.isNumber()) {
            return null;
        }
        double value = node.asDouble();
        if (value < 0.0 || value > 1.0) {
            return null;
        }
        return Math.round(value * 100.0) / 100.0;
    }

    private String stripMarkdownFences(String text) {
        if (text.startsWith("```")) {
            int firstNewline = text.indexOf('\n');
            if (firstNewline > 0) {
                text = text.substring(firstNewline + 1);
            }
            if (text.endsWith("```")) {
                text = text.substring(0, text.length() - 3);
            }
        }
        return text.trim();
    }

    private List<String> readValidatedStringList(JsonNode root, String fieldName) {
        JsonNode node = root.get(fieldName);
        if (node == null || node.isNull()) {
            return List.of();
        }
        if (!node.isArray()) {
            throw new AiProcessingException("AI field '" + fieldName + "' must be a JSON array.");
        }
        Set<String> items = new LinkedHashSet<>();
        for (JsonNode item : node) {
            if (!item.isString()) {
                throw new AiProcessingException("AI field '" + fieldName + "' must contain only strings.");
            }
            String value = item.asString().trim();
            if (!value.isEmpty() && value.length() <= 120) {
                items.add(value);
            }
            if (items.size() >= MAX_LIST_ITEMS) {
                break;
            }
        }
        return new ArrayList<>(items);
    }

    private Integer readNullableExperience(JsonNode root, String fieldName) {
        JsonNode node = root.get(fieldName);
        if (node == null || node.isNull()) {
            return null;
        }
        if (!node.isNumber()) {
            throw new AiProcessingException("AI field '" + fieldName + "' must be a number or null.");
        }
        int value = node.asInt();
        if (value < 0 || value > 50) {
            throw new AiProcessingException("AI field '" + fieldName + "' is out of valid range (0-50).");
        }
        return value;
    }

    private String readBoundedString(JsonNode root, String fieldName) {
        JsonNode node = root.get(fieldName);
        if (node == null || node.isNull()) {
            return null;
        }
        if (!node.isString()) {
            throw new AiProcessingException("AI field '" + fieldName + "' must be a string.");
        }
        String value = node.asString().trim();
        return value.length() > MAX_TEXT_LENGTH ? value.substring(0, MAX_TEXT_LENGTH) : value;
    }
}
