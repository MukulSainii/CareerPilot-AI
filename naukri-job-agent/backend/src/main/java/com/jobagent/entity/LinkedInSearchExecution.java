package com.jobagent.entity;

import com.jobagent.entity.enums.SearchExecutionStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@Entity
@Table(name = "linkedin_search_executions")
public class LinkedInSearchExecution {

    @Id
    @Column(name = "id", nullable = false, length = 64)
    private String id;

    @Column(name = "provider_name", nullable = false, length = 80)
    private String providerName;

    @Column(name = "boolean_query", nullable = false, length = 1000)
    private String booleanQuery;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "filters_json", columnDefinition = "JSON")
    private Map<String, Object> filtersJson = new LinkedHashMap<>();

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private SearchExecutionStatus status = SearchExecutionStatus.RUNNING;

    @Column(name = "total_discovered", nullable = false)
    private Integer totalDiscovered = 0;

    @Column(name = "new_posts_saved", nullable = false)
    private Integer newPostsSaved = 0;

    @Column(name = "duplicates_skipped", nullable = false)
    private Integer duplicatesSkipped = 0;

    @Column(name = "opportunities_extracted", nullable = false)
    private Integer opportunitiesExtracted = 0;

    @Column(name = "pages_fetched", nullable = false)
    private Integer pagesFetched = 0;

    @Column(name = "error_message", columnDefinition = "LONGTEXT")
    private String errorMessage;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "cancellation_requested", nullable = false)
    private Boolean cancellationRequested = Boolean.FALSE;

    public LinkedInSearchExecution() {
    }

    @PrePersist
    protected void onCreate() {
        if (this.startedAt == null) {
            this.startedAt = Instant.now();
        }
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getProviderName() {
        return providerName;
    }

    public void setProviderName(String providerName) {
        this.providerName = providerName;
    }

    public String getBooleanQuery() {
        return booleanQuery;
    }

    public void setBooleanQuery(String booleanQuery) {
        this.booleanQuery = booleanQuery;
    }

    public Map<String, Object> getFiltersJson() {
        return filtersJson;
    }

    public void setFiltersJson(Map<String, Object> filtersJson) {
        this.filtersJson = filtersJson == null ? new LinkedHashMap<>() : new LinkedHashMap<>(filtersJson);
    }

    public SearchExecutionStatus getStatus() {
        return status;
    }

    public void setStatus(SearchExecutionStatus status) {
        this.status = status;
    }

    public Integer getTotalDiscovered() {
        return totalDiscovered;
    }

    public void setTotalDiscovered(Integer totalDiscovered) {
        this.totalDiscovered = totalDiscovered;
    }

    public Integer getNewPostsSaved() {
        return newPostsSaved;
    }

    public void setNewPostsSaved(Integer newPostsSaved) {
        this.newPostsSaved = newPostsSaved;
    }

    public Integer getDuplicatesSkipped() {
        return duplicatesSkipped;
    }

    public void setDuplicatesSkipped(Integer duplicatesSkipped) {
        this.duplicatesSkipped = duplicatesSkipped;
    }

    public Integer getOpportunitiesExtracted() {
        return opportunitiesExtracted;
    }

    public void setOpportunitiesExtracted(Integer opportunitiesExtracted) {
        this.opportunitiesExtracted = opportunitiesExtracted;
    }

    public Integer getPagesFetched() {
        return pagesFetched;
    }

    public void setPagesFetched(Integer pagesFetched) {
        this.pagesFetched = pagesFetched;
    }

    public String getErrorMessage() {
        return errorMessage;
    }

    public void setErrorMessage(String errorMessage) {
        this.errorMessage = errorMessage;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public void setStartedAt(Instant startedAt) {
        this.startedAt = startedAt;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public void setCompletedAt(Instant completedAt) {
        this.completedAt = completedAt;
    }

    public Boolean getCancellationRequested() {
        return cancellationRequested;
    }

    public void setCancellationRequested(Boolean cancellationRequested) {
        this.cancellationRequested = cancellationRequested;
    }
}
