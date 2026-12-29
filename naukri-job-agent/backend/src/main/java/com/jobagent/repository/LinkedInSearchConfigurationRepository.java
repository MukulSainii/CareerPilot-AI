package com.jobagent.repository;

import com.jobagent.entity.LinkedInSearchConfiguration;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LinkedInSearchConfigurationRepository extends JpaRepository<LinkedInSearchConfiguration, Long> {

    List<LinkedInSearchConfiguration> findAllByOrderByIsDefaultDescUpdatedAtDesc();

    Optional<LinkedInSearchConfiguration> findFirstByIsDefaultTrue();
}
