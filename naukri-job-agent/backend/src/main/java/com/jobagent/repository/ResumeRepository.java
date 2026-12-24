package com.jobagent.repository;

import com.jobagent.entity.Resume;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ResumeRepository extends JpaRepository<Resume, Long> {

    List<Resume> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<Resume> findByIsOriginalOrderByCreatedAtDesc(Boolean isOriginal);

    Optional<Resume> findFirstByUserIdAndIsOriginalTrueOrderByCreatedAtDesc(Long userId);
}
