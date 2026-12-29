package com.jobagent.ai;

import com.jobagent.dto.HiringPostAnalysisResponse;
import com.jobagent.entity.HiringPost;
import com.jobagent.entity.Job;
import com.jobagent.entity.Resume;

import java.util.List;

/**
 * Gateway abstraction over Spring AI LLM calls so analysis and customization can be tested with mocks.
 */
public interface AiAnalysisGateway {

    boolean isAvailable();

    AiJobExtraction analyzeJob(Job job, Resume resume);

    default HiringPostAnalysisResponse analyzeHiringPost(HiringPost post) {
        throw new UnsupportedOperationException("Hiring post analysis via AI is not implemented.");
    }

    default String customizeResume(Job job, Resume resume, List<String> matchedSkills) {
        throw new UnsupportedOperationException("Resume customization via AI is not implemented.");
    }
}
