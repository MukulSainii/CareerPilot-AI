package com.jobagent.repository;

import com.jobagent.entity.JobApplication;
import com.jobagent.entity.enums.ApplicationStatus;
import com.jobagent.entity.enums.ApplicationTrackingStatus;
import com.jobagent.entity.enums.ApplicationType;
import com.jobagent.entity.enums.ApprovalStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ApplicationRepository extends JpaRepository<JobApplication, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from JobApplication a where a.id = :id")
    Optional<JobApplication> findByIdForUpdate(@Param("id") Long id);

    Optional<JobApplication> findByJobId(Long jobId);

    boolean existsByJobId(Long jobId);

    List<JobApplication> findByApplicationStatusOrderByUpdatedAtDesc(ApplicationStatus applicationStatus);

    List<JobApplication> findByApplicationStatusOrderByAppliedAtDescUpdatedAtDesc(ApplicationStatus applicationStatus);

    List<JobApplication> findByApplicationStatusNotAndApplicationTypeNotOrderByUpdatedAtDesc(
            ApplicationStatus excludedStatus,
            ApplicationType excludedType
    );

    List<JobApplication> findByApplicationStatusNotAndApplicationTypeOrderByUpdatedAtDesc(
            ApplicationStatus excludedStatus,
            ApplicationType applicationType
    );

    List<JobApplication> findByApprovalStatusOrderByUpdatedAtDesc(ApprovalStatus approvalStatus);

    List<JobApplication> findAllByOrderByUpdatedAtDesc();

    long countByApplicationStatus(ApplicationStatus applicationStatus);

    long countByApprovalStatus(ApprovalStatus approvalStatus);

    long countByApplicationStatusInAndApplicationTypeNot(
            Collection<ApplicationStatus> statuses,
            ApplicationType excludedType
    );

    long countByApplicationStatusInAndApplicationType(
            Collection<ApplicationStatus> statuses,
            ApplicationType applicationType
    );

    long countByApplicationStatusAndTrackingStatus(
            ApplicationStatus applicationStatus,
            ApplicationTrackingStatus trackingStatus
    );

    long countByApplicationStatusAndTrackingStatusIn(
            ApplicationStatus applicationStatus,
            Collection<ApplicationTrackingStatus> trackingStatuses
    );
}
