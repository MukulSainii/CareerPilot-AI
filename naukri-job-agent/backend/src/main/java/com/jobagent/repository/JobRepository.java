package com.jobagent.repository;

import com.jobagent.entity.Job;
import com.jobagent.entity.enums.JobSource;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface JobRepository extends JpaRepository<Job, Long> {

    Optional<Job> findBySourceAndExternalJobId(JobSource source, String externalJobId);

    boolean existsBySourceAndExternalJobId(JobSource source, String externalJobId);

    boolean existsByJobUrl(String jobUrl);

    boolean existsByTitleIgnoreCaseAndCompanyNameIgnoreCaseAndLocationIgnoreCase(
            String title, String companyName, String location
    );

    List<Job> findByCompanyNameContainingIgnoreCase(String companyName);

    List<Job> findByLocationContainingIgnoreCase(String location);

    List<Job> findAllByOrderByCreatedAtDesc();
}
