package com.jobagent.repository;

import com.jobagent.entity.JobAnalysis;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface JobAnalysisRepository extends JpaRepository<JobAnalysis, Long> {

    Optional<JobAnalysis> findByJobIdAndResumeId(Long jobId, Long resumeId);

    Optional<JobAnalysis> findFirstByJobIdOrderByCreatedAtDesc(Long jobId);

    List<JobAnalysis> findByJobIdOrderByCreatedAtDesc(Long jobId);

    List<JobAnalysis> findAllByOrderByCreatedAtDesc();

    List<JobAnalysis> findByMatchScoreGreaterThanEqualOrderByMatchScoreDesc(Integer minScore);

    long countByMatchScoreGreaterThanEqual(Integer minScore);
}
