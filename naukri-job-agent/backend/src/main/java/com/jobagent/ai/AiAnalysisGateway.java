package com.jobagent.ai;

import com.jobagent.entity.Job;
import com.jobagent.entity.Resume;

import java.util.List;

/**
 * Gateway abstraction over Spring AI LLM calls so analysis and customization can be tested with mocks.
 */
public interface AiAnalysisGateway {

    boolean isAvailable();

    AiJobExtraction analyzeJob(Job job, Resume resume);

    default String customizeResume(Job job, Resume resume, List<String> matchedSkills) {
        throw new UnsupportedOperationException("Resume customization via AI is not implemented.");
    }
}
