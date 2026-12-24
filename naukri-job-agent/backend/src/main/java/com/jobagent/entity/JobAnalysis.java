package com.jobagent.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(
        name = "job_analyses",
        uniqueConstraints = @UniqueConstraint(name = "uk_job_analyses_job_resume", columnNames = {"job_id", "resume_id"})
)
public class JobAnalysis {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false)
    private Job job;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "resume_id", nullable = false)
    private Resume resume;

    @Column(name = "match_score", nullable = false)
    private Integer matchScore;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "matching_skills", nullable = false, columnDefinition = "JSON")
    private List<String> matchingSkills = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "missing_skills", nullable = false, columnDefinition = "JSON")
    private List<String> missingSkills = new ArrayList<>();

    @Column(name = "experience_match", nullable = false)
    private Boolean experienceMatch = Boolean.FALSE;

    @Column(name = "recommendation", nullable = false, length = 60)
    private String recommendation;

    @Column(name = "analysis_explanation", columnDefinition = "LONGTEXT")
    private String analysisExplanation;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public JobAnalysis() {
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Job getJob() {
        return job;
    }

    public void setJob(Job job) {
        this.job = job;
    }

    public Resume getResume() {
        return resume;
    }

    public void setResume(Resume resume) {
        this.resume = resume;
    }

    public Integer getMatchScore() {
        return matchScore;
    }

    public void setMatchScore(Integer matchScore) {
        this.matchScore = matchScore;
    }

    public List<String> getMatchingSkills() {
        return matchingSkills;
    }

    public void setMatchingSkills(List<String> matchingSkills) {
        this.matchingSkills = matchingSkills == null ? new ArrayList<>() : new ArrayList<>(matchingSkills);
    }

    public List<String> getMissingSkills() {
        return missingSkills;
    }

    public void setMissingSkills(List<String> missingSkills) {
        this.missingSkills = missingSkills == null ? new ArrayList<>() : new ArrayList<>(missingSkills);
    }

    public Boolean getExperienceMatch() {
        return experienceMatch;
    }

    public void setExperienceMatch(Boolean experienceMatch) {
        this.experienceMatch = experienceMatch;
    }

    public String getRecommendation() {
        return recommendation;
    }

    public void setRecommendation(String recommendation) {
        this.recommendation = recommendation;
    }

    public String getAnalysisExplanation() {
        return analysisExplanation;
    }

    public void setAnalysisExplanation(String analysisExplanation) {
        this.analysisExplanation = analysisExplanation;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
