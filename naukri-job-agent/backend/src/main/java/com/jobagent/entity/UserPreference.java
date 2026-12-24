package com.jobagent.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Entity
@Table(name = "user_preferences")
public class UserPreference {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "target_roles", nullable = false, columnDefinition = "JSON")
    private List<String> targetRoles = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "skills", nullable = false, columnDefinition = "JSON")
    private List<String> skills = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "preferred_locations", nullable = false, columnDefinition = "JSON")
    private List<String> preferredLocations = new ArrayList<>();

    @Column(name = "minimum_experience", nullable = false)
    private Integer minimumExperience;

    @Column(name = "maximum_experience", nullable = false)
    private Integer maximumExperience;

    @Column(name = "minimum_match_score", nullable = false)
    private Integer minimumMatchScore = 70;

    @Column(name = "approval_required", nullable = false)
    private Boolean approvalRequired = Boolean.TRUE;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "saved_profile_answers", columnDefinition = "JSON")
    private Map<String, String> savedProfileAnswers = new LinkedHashMap<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public UserPreference() {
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

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public List<String> getTargetRoles() {
        return targetRoles;
    }

    public void setTargetRoles(List<String> targetRoles) {
        this.targetRoles = targetRoles == null ? new ArrayList<>() : new ArrayList<>(targetRoles);
    }

    public List<String> getSkills() {
        return skills;
    }

    public void setSkills(List<String> skills) {
        this.skills = skills == null ? new ArrayList<>() : new ArrayList<>(skills);
    }

    public List<String> getPreferredLocations() {
        return preferredLocations;
    }

    public void setPreferredLocations(List<String> preferredLocations) {
        this.preferredLocations = preferredLocations == null ? new ArrayList<>() : new ArrayList<>(preferredLocations);
    }

    public Integer getMinimumExperience() {
        return minimumExperience;
    }

    public void setMinimumExperience(Integer minimumExperience) {
        this.minimumExperience = minimumExperience;
    }

    public Integer getMaximumExperience() {
        return maximumExperience;
    }

    public void setMaximumExperience(Integer maximumExperience) {
        this.maximumExperience = maximumExperience;
    }

    public Integer getMinimumMatchScore() {
        return minimumMatchScore;
    }

    public void setMinimumMatchScore(Integer minimumMatchScore) {
        this.minimumMatchScore = minimumMatchScore;
    }

    public Boolean getApprovalRequired() {
        return approvalRequired;
    }

    public void setApprovalRequired(Boolean approvalRequired) {
        this.approvalRequired = approvalRequired;
    }

    public Map<String, String> getSavedProfileAnswers() {
        return savedProfileAnswers;
    }

    public void setSavedProfileAnswers(Map<String, String> savedProfileAnswers) {
        this.savedProfileAnswers = savedProfileAnswers == null
                ? new LinkedHashMap<>()
                : new LinkedHashMap<>(savedProfileAnswers);
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
