package com.jobagent.ai;

import com.jobagent.config.AiConfig;
import com.jobagent.dto.HiringPostAnalysisResponse;
import com.jobagent.entity.HiringPost;
import com.jobagent.entity.Job;
import com.jobagent.entity.Resume;
import com.jobagent.exception.AiProcessingException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class SpringAiAnalysisGateway implements AiAnalysisGateway {

    private static final Logger log = LoggerFactory.getLogger(SpringAiAnalysisGateway.class);

    private final ChatClient chatClient;
    private final AiConfig aiConfig;
    private final AiResponseParser responseParser;

    public SpringAiAnalysisGateway(
            ChatClient jobAgentChatClient,
            AiConfig aiConfig,
            AiResponseParser responseParser) {
        this.chatClient = jobAgentChatClient;
        this.aiConfig = aiConfig;
        this.responseParser = responseParser;
    }

    @Override
    public boolean isAvailable() {
        return aiConfig.isLiveAiConfigured();
    }

    @Override
    public AiJobExtraction analyzeJob(Job job, Resume resume) {
        if (!isAvailable()) {
            throw new AiProcessingException("Spring AI provider API key is not configured.");
        }

        String sanitizedJd = sanitizeUntrustedInput(job.getJobDescription(), "job_description");
        String sanitizedResume = sanitizeUntrustedInput(resume.getExtractedText(), "resume_text");
        String userPrompt = JobAnalysisPrompt.buildUserPrompt(
                job.getTitle(),
                job.getCompanyName(),
                job.getLocation(),
                sanitizedJd,
                sanitizedResume
        );

        try {
            String rawResponse = chatClient.prompt()
                    .system(JobAnalysisPrompt.SYSTEM_PROMPT)
                    .user(userPrompt)
                    .call()
                    .content();
            return responseParser.parseJobAnalysis(rawResponse);
        } catch (AiProcessingException ex) {
            log.warn("Invalid AI response for job id={}: {}", job.getId(), ex.getMessage());
            throw ex;
        } catch (RuntimeException ex) {
            log.warn("Spring AI call failed for job id={}: {}", job.getId(), ex.getMessage());
            throw new AiProcessingException("LLM provider call failed: " + ex.getMessage(), ex);
        }
    }

    @Override
    public HiringPostAnalysisResponse analyzeHiringPost(HiringPost post) {
        if (!isAvailable()) {
            throw new AiProcessingException("Spring AI provider API key is not configured.");
        }

        String sanitizedContent = sanitizeUntrustedInput(post.getContent(), "hiring_post");
        String userPrompt = HiringPostAnalysisPrompt.buildUserPrompt(
                post.getAuthorName(),
                post.getAuthorDesignation(),
                post.getAuthorProfileUrl(),
                post.getCompanyName(),
                post.getPostUrl(),
                sanitizedContent
        );

        try {
            String rawResponse = chatClient.prompt()
                    .system(HiringPostAnalysisPrompt.SYSTEM_PROMPT)
                    .user(userPrompt)
                    .call()
                    .content();
            return responseParser.parseHiringPostAnalysis(post.getId(), rawResponse);
        } catch (AiProcessingException ex) {
            log.warn("Invalid AI response for hiring post id={}: {}", post.getId(), ex.getMessage());
            throw ex;
        } catch (RuntimeException ex) {
            log.warn("Spring AI call failed for hiring post id={}: {}", post.getId(), ex.getMessage());
            throw new AiProcessingException("LLM provider call failed: " + ex.getMessage(), ex);
        }
    }

    @Override
    public String customizeResume(Job job, Resume resume, List<String> matchedSkills) {
        if (!isAvailable()) {
            throw new AiProcessingException("Spring AI provider API key is not configured.");
        }

        String sanitizedJd = sanitizeUntrustedInput(job.getJobDescription(), "job_description");
        String sanitizedResume = sanitizeUntrustedInput(resume.getExtractedText(), "resume_text");
        String userPrompt = ResumeCustomizationPrompt.buildUserPrompt(
                job.getTitle(),
                job.getCompanyName(),
                matchedSkills == null ? "" : String.join(", ", matchedSkills),
                sanitizedJd,
                sanitizedResume
        );

        try {
            String output = chatClient.prompt()
                    .system(ResumeCustomizationPrompt.SYSTEM_PROMPT)
                    .user(userPrompt)
                    .call()
                    .content();
            if (output == null || output.isBlank()) {
                throw new AiProcessingException("AI returned an empty customized resume.");
            }
            return output.trim();
        } catch (AiProcessingException ex) {
            throw ex;
        } catch (RuntimeException ex) {
            log.warn("Spring AI resume customization failed for job id={}: {}", job.getId(), ex.getMessage());
            throw new AiProcessingException("LLM customization call failed: " + ex.getMessage(), ex);
        }
    }

    private String sanitizeUntrustedInput(String input, String tagName) {
        if (input == null) {
            return "";
        }
        String sanitized = input
                .replace("</" + tagName + ">", "[removed-tag]")
                .replace("<" + tagName + ">", "[removed-tag]");
        int maxLen = aiConfig.getMaxInputChars();
        if (sanitized.length() > maxLen) {
            log.debug("Truncating {} input from {} to {} characters to respect token limits.",
                    tagName, sanitized.length(), maxLen);
            return sanitized.substring(0, maxLen);
        }
        return sanitized;
    }
}
