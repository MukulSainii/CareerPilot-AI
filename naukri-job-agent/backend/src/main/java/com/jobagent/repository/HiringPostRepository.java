package com.jobagent.repository;

import com.jobagent.entity.HiringPost;
import com.jobagent.entity.enums.JobSource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface HiringPostRepository extends JpaRepository<HiringPost, Long> {

    Optional<HiringPost> findBySourceAndSourcePostId(JobSource source, String sourcePostId);

    boolean existsBySourceAndSourcePostId(JobSource source, String sourcePostId);

    Optional<HiringPost> findByPostUrlHash(String postUrlHash);

    boolean existsByPostUrlHash(String postUrlHash);

    boolean existsByContentHash(String contentHash);

    Optional<HiringPost> findFirstByContentHash(String contentHash);

    Page<HiringPost> findAllByOrderByCreatedAtDesc(Pageable pageable);

    List<HiringPost> findAllByOrderByCreatedAtDesc();
}
