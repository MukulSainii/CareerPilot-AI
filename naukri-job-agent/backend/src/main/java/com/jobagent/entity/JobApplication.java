package com.jobagent.entity;

import com.jobagent.entity.enums.ApplicationMethod;
import com.jobagent.entity.enums.ApplicationStatus;
import com.jobagent.entity.enums.ApplicationTrackingStatus;
import com.jobagent.entity.enums.ApplicationType;
import com.jobagent.entity.enums.ApprovalStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Entity
@Table(
        name = "applications",
        uniqueConstraints = @UniqueConstraint(name = "uk_applications_job", columnNames = {"job_id"})
)
public class JobApplication {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false, unique = true)
    private Job job;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "resume_id", nullable = false)
    private Resume resume;

    @Enumerated(EnumType.STRING)
    @Column(name = "application_status", nullable = false, length = 40)
    private ApplicationStatus applicationStatus = ApplicationStatus.DISCOVERED;

    @Enumerated(EnumType.STRING)
    @Column(name = "approval_status", nullable = false, length = 40)
    private ApprovalStatus approvalStatus = ApprovalStatus.PENDING;

    /**
     * Business version of the application form; approvals are bound to this exact version.
     */
    @Column(name = "application_version", nullable = false)
    private Integer applicationVersion = 1;

    /**
     * Optimistic lock counter to prevent concurrent duplicate submissions.
     */
    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    @Column(name = "applied_at")
    private Instant appliedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "application_type", nullable = false, length = 40)
    private ApplicationType applicationType = ApplicationType.DIRECT_APPLY;

    @Enumerated(EnumType.STRING)
    @Column(name = "tracking_status", length = 40)
    private ApplicationTrackingStatus trackingStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "application_method", length = 30)
    private ApplicationMethod applicationMethod;

    @Column(name = "tracking_notes", columnDefinition = "LONGTEXT")
    private String trackingNotes;

    @Column(name = "company_career_url", length = 1024)
    private String companyCareerUrl;

    @Column(name = "submission_reference", length = 255)
    private String submissionReference;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "prepared_fields", columnDefinition = "JSON")
    private Map<String, String> preparedFields = new LinkedHashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "missing_fields", columnDefinition = "JSON")
    private List<String> missingFields = new ArrayList<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public JobApplication() {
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

    public ApplicationStatus getApplicationStatus() {
        return applicationStatus;
    }

    public void setApplicationStatus(ApplicationStatus applicationStatus) {
        this.applicationStatus = applicationStatus;
    }

    public ApprovalStatus getApprovalStatus() {
        return approvalStatus;
    }

    public void setApprovalStatus(ApprovalStatus approvalStatus) {
        this.approvalStatus = approvalStatus;
    }

    public Integer getApplicationVersion() {
        return applicationVersion;
    }

    public void setApplicationVersion(Integer applicationVersion) {
        this.applicationVersion = applicationVersion;
    }

    public Long getVersion() {
        return version;
    }

    public Instant getAppliedAt() {
        return appliedAt;
    }

    public void setAppliedAt(Instant appliedAt) {
        this.appliedAt = appliedAt;
    }

    public ApplicationType getApplicationType() {
        return applicationType;
    }

    public void setApplicationType(ApplicationType applicationType) {
        this.applicationType = applicationType == null ? ApplicationType.DIRECT_APPLY : applicationType;
    }

    public ApplicationTrackingStatus getTrackingStatus() {
        return trackingStatus;
    }

    public void setTrackingStatus(ApplicationTrackingStatus trackingStatus) {
        this.trackingStatus = trackingStatus;
    }

    public ApplicationMethod getApplicationMethod() {
        return applicationMethod;
    }

    public void setApplicationMethod(ApplicationMethod applicationMethod) {
        this.applicationMethod = applicationMethod;
    }

    public String getTrackingNotes() {
        return trackingNotes;
    }

    public void setTrackingNotes(String trackingNotes) {
        this.trackingNotes = trackingNotes;
    }

    public String getCompanyCareerUrl() {
        return companyCareerUrl;
    }

    public void setCompanyCareerUrl(String companyCareerUrl) {
        this.companyCareerUrl = companyCareerUrl;
    }

    public String getSubmissionReference() {
        return submissionReference;
    }

    public void setSubmissionReference(String submissionReference) {
        this.submissionReference = submissionReference;
    }

    public Map<String, String> getPreparedFields() {
        return preparedFields;
    }

    public void setPreparedFields(Map<String, String> preparedFields) {
        this.preparedFields = preparedFields == null ? new LinkedHashMap<>() : new LinkedHashMap<>(preparedFields);
    }

    public List<String> getMissingFields() {
        return missingFields;
    }

    public void setMissingFields(List<String> missingFields) {
        this.missingFields = missingFields == null ? new ArrayList<>() : new ArrayList<>(missingFields);
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
