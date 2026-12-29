package com.jobagent.entity;

import com.jobagent.entity.enums.DatePostedFilter;
import com.jobagent.entity.enums.LinkedInContentType;
import com.jobagent.entity.enums.LinkedInSearchType;
import com.jobagent.entity.enums.PostedByFilter;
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
import java.util.List;

@Entity
@Table(name = "linkedin_search_configurations")
public class LinkedInSearchConfiguration {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @Column(name = "boolean_query", nullable = false, length = 1000)
    private String booleanQuery;

    @Enumerated(EnumType.STRING)
    @Column(name = "search_type", nullable = false, length = 20)
    private LinkedInSearchType searchType = LinkedInSearchType.POSTS;

    @Enumerated(EnumType.STRING)
    @Column(name = "content_type", nullable = false, length = 20)
    private LinkedInContentType contentType = LinkedInContentType.ALL;

    @Enumerated(EnumType.STRING)
    @Column(name = "date_posted", length = 30)
    private DatePostedFilter datePosted = DatePostedFilter.PAST_WEEK;

    @Column(name = "custom_date_from")
    private LocalDate customDateFrom;

    @Column(name = "custom_date_to")
    private LocalDate customDateTo;

    @Enumerated(EnumType.STRING)
    @Column(name = "posted_by", length = 30)
    private PostedByFilter postedBy = PostedByFilter.ANYONE;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "locations", nullable = false, columnDefinition = "JSON")
    private List<String> locations = new ArrayList<>();

    @Column(name = "experience_min")
    private Integer experienceMin;

    @Column(name = "experience_max")
    private Integer experienceMax;

    @Column(name = "is_default", nullable = false)
    private Boolean isDefault = Boolean.FALSE;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public LinkedInSearchConfiguration() {
    }

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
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

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getBooleanQuery() {
        return booleanQuery;
    }

    public void setBooleanQuery(String booleanQuery) {
        this.booleanQuery = booleanQuery;
    }

    public LinkedInSearchType getSearchType() {
        return searchType;
    }

    public void setSearchType(LinkedInSearchType searchType) {
        this.searchType = searchType;
    }

    public LinkedInContentType getContentType() {
        return contentType;
    }

    public void setContentType(LinkedInContentType contentType) {
        this.contentType = contentType == null ? LinkedInContentType.ALL : contentType;
    }

    public DatePostedFilter getDatePosted() {
        return datePosted;
    }

    public void setDatePosted(DatePostedFilter datePosted) {
        this.datePosted = datePosted;
    }

    public LocalDate getCustomDateFrom() {
        return customDateFrom;
    }

    public void setCustomDateFrom(LocalDate customDateFrom) {
        this.customDateFrom = customDateFrom;
    }

    public LocalDate getCustomDateTo() {
        return customDateTo;
    }

    public void setCustomDateTo(LocalDate customDateTo) {
        this.customDateTo = customDateTo;
    }

    public PostedByFilter getPostedBy() {
        return postedBy;
    }

    public void setPostedBy(PostedByFilter postedBy) {
        this.postedBy = postedBy;
    }

    public List<String> getLocations() {
        return locations;
    }

    public void setLocations(List<String> locations) {
        this.locations = locations == null ? new ArrayList<>() : new ArrayList<>(locations);
    }

    public Integer getExperienceMin() {
        return experienceMin;
    }

    public void setExperienceMin(Integer experienceMin) {
        this.experienceMin = experienceMin;
    }

    public Integer getExperienceMax() {
        return experienceMax;
    }

    public void setExperienceMax(Integer experienceMax) {
        this.experienceMax = experienceMax;
    }

    public Boolean getIsDefault() {
        return isDefault;
    }

    public void setIsDefault(Boolean isDefault) {
        this.isDefault = isDefault;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
