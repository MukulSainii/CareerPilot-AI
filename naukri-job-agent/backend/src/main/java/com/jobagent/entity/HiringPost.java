package com.jobagent.entity;

import com.jobagent.entity.enums.JobSource;
import com.jobagent.entity.enums.LinkedInContentType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Entity
@Table(name = "hiring_posts")
public class HiringPost {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(name = "source", nullable = false, length = 40)
    private JobSource source = JobSource.LINKEDIN;

    @Enumerated(EnumType.STRING)
    @Column(name = "content_type", nullable = false, length = 20)
    private LinkedInContentType contentType = LinkedInContentType.POSTS;

    @Column(name = "source_post_id", length = 150)
    private String sourcePostId;

    @Column(name = "post_url", length = 1024)
    private String postUrl;

    @Column(name = "post_url_hash", length = 64, unique = true)
    private String postUrlHash;

    @Column(name = "content", nullable = false, columnDefinition = "LONGTEXT")
    private String content;

    @Column(name = "content_hash", nullable = false, length = 64)
    private String contentHash;

    @Column(name = "posted_date")
    private LocalDate postedDate;

    @Column(name = "author_name", length = 255)
    private String authorName;

    @Column(name = "author_profile_url", length = 1024)
    private String authorProfileUrl;

    @Column(name = "author_designation", length = 255)
    private String authorDesignation;

    @Column(name = "author_type", length = 40)
    private String authorType;

    @Column(name = "company_name", length = 255)
    private String companyName;

    @Column(name = "search_query", length = 1000)
    private String searchQuery;

    @Column(name = "search_provider", length = 80)
    private String searchProvider;

    @Column(name = "extraction_timestamp", nullable = false)
    private Instant extractionTimestamp;

    @Column(name = "is_genuine_hiring")
    private Boolean isGenuineHiring;

    @Column(name = "ai_analyzed", nullable = false)
    private Boolean aiAnalyzed = Boolean.FALSE;

    @Column(name = "ai_analysis_source", length = 60)
    private String aiAnalysisSource;

    @Column(name = "ai_summary", columnDefinition = "LONGTEXT")
    private String aiSummary;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "ai_missing_info", columnDefinition = "JSON")
    private List<String> aiMissingInfo = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "ai_confidence_scores", columnDefinition = "JSON")
    private Map<String, Double> aiConfidenceScores = new LinkedHashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "ai_raw_analysis", columnDefinition = "JSON")
    private Map<String, Object> aiRawAnalysis = new LinkedHashMap<>();

    @Column(name = "ai_analyzed_at")
    private Instant aiAnalyzedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public HiringPost() {
    }

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
        if (this.extractionTimestamp == null) {
            this.extractionTimestamp = now;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public JobSource getSource() {
        return source;
    }

    public void setSource(JobSource source) {
        this.source = source;
    }

    public LinkedInContentType getContentType() {
        return contentType;
    }

    public void setContentType(LinkedInContentType contentType) {
        this.contentType = contentType == null ? LinkedInContentType.POSTS : contentType;
    }

    public String getSourcePostId() {
        return sourcePostId;
    }

    public void setSourcePostId(String sourcePostId) {
        this.sourcePostId = sourcePostId;
    }

    public String getPostUrl() {
        return postUrl;
    }

    public void setPostUrl(String postUrl) {
        this.postUrl = postUrl;
    }

    public String getPostUrlHash() {
        return postUrlHash;
    }

    public void setPostUrlHash(String postUrlHash) {
        this.postUrlHash = postUrlHash;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }

    public String getContentHash() {
        return contentHash;
    }

    public void setContentHash(String contentHash) {
        this.contentHash = contentHash;
    }

    public LocalDate getPostedDate() {
        return postedDate;
    }

    public void setPostedDate(LocalDate postedDate) {
        this.postedDate = postedDate;
    }

    public String getAuthorName() {
        return authorName;
    }

    public void setAuthorName(String authorName) {
        this.authorName = authorName;
    }

    public String getAuthorProfileUrl() {
        return authorProfileUrl;
    }

    public void setAuthorProfileUrl(String authorProfileUrl) {
        this.authorProfileUrl = authorProfileUrl;
    }

    public String getAuthorDesignation() {
        return authorDesignation;
    }

    public void setAuthorDesignation(String authorDesignation) {
        this.authorDesignation = authorDesignation;
    }

    public String getAuthorType() {
        return authorType;
    }

    public void setAuthorType(String authorType) {
        this.authorType = authorType;
    }

    public String getCompanyName() {
        return companyName;
    }

    public void setCompanyName(String companyName) {
        this.companyName = companyName;
    }

    public String getSearchQuery() {
        return searchQuery;
    }

    public void setSearchQuery(String searchQuery) {
        this.searchQuery = searchQuery;
    }

    public String getSearchProvider() {
        return searchProvider;
    }

    public void setSearchProvider(String searchProvider) {
        this.searchProvider = searchProvider;
    }

    public Instant getExtractionTimestamp() {
        return extractionTimestamp;
    }

    public void setExtractionTimestamp(Instant extractionTimestamp) {
        this.extractionTimestamp = extractionTimestamp;
    }

    public Boolean getIsGenuineHiring() {
        return isGenuineHiring;
    }

    public void setIsGenuineHiring(Boolean isGenuineHiring) {
        this.isGenuineHiring = isGenuineHiring;
    }

    public Boolean getAiAnalyzed() {
        return aiAnalyzed;
    }

    public void setAiAnalyzed(Boolean aiAnalyzed) {
        this.aiAnalyzed = aiAnalyzed;
    }

    public String getAiAnalysisSource() {
        return aiAnalysisSource;
    }

    public void setAiAnalysisSource(String aiAnalysisSource) {
        this.aiAnalysisSource = aiAnalysisSource;
    }

    public String getAiSummary() {
        return aiSummary;
    }

    public void setAiSummary(String aiSummary) {
        this.aiSummary = aiSummary;
    }

    public List<String> getAiMissingInfo() {
        return aiMissingInfo;
    }

    public void setAiMissingInfo(List<String> aiMissingInfo) {
        this.aiMissingInfo = aiMissingInfo == null ? new ArrayList<>() : new ArrayList<>(aiMissingInfo);
    }

    public Map<String, Double> getAiConfidenceScores() {
        return aiConfidenceScores;
    }

    public void setAiConfidenceScores(Map<String, Double> aiConfidenceScores) {
        this.aiConfidenceScores = aiConfidenceScores == null
                ? new LinkedHashMap<>()
                : new LinkedHashMap<>(aiConfidenceScores);
    }

    public Map<String, Object> getAiRawAnalysis() {
        return aiRawAnalysis;
    }

    public void setAiRawAnalysis(Map<String, Object> aiRawAnalysis) {
        this.aiRawAnalysis = aiRawAnalysis == null
                ? new LinkedHashMap<>()
                : new LinkedHashMap<>(aiRawAnalysis);
    }

    public Instant getAiAnalyzedAt() {
        return aiAnalyzedAt;
    }

    public void setAiAnalyzedAt(Instant aiAnalyzedAt) {
        this.aiAnalyzedAt = aiAnalyzedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
