package com.jobagent.repository;

import com.jobagent.entity.LinkedInSearchExecution;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LinkedInSearchExecutionRepository extends JpaRepository<LinkedInSearchExecution, String> {

    List<LinkedInSearchExecution> findTop20ByOrderByStartedAtDesc();
}
