package com.jobagent.repository;

import com.jobagent.entity.ApplicationApproval;
import com.jobagent.entity.enums.ApprovalStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ApprovalRepository extends JpaRepository<ApplicationApproval, Long> {

    List<ApplicationApproval> findByApplicationIdOrderByCreatedAtDesc(Long applicationId);

    Optional<ApplicationApproval> findByApplicationIdAndApplicationVersionAndApprovalStatus(
            Long applicationId,
            Integer applicationVersion,
            ApprovalStatus approvalStatus
    );
}
