package com.jobagent.repository;

import com.jobagent.entity.ApplicationAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ApplicationAuditLogRepository extends JpaRepository<ApplicationAuditLog, Long> {

    List<ApplicationAuditLog> findByApplicationIdOrderByCreatedAtAsc(Long applicationId);
}
