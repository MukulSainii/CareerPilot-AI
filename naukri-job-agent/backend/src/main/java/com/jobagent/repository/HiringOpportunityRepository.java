package com.jobagent.repository;

import com.jobagent.entity.HiringOpportunity;
import com.jobagent.entity.enums.JobSource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface HiringOpportunityRepository extends JpaRepository<HiringOpportunity, Long> {

    List<HiringOpportunity> findByHiringPostIdOrderByIdAsc(Long hiringPostId);

    Optional<HiringOpportunity> findByHiringPostIdAndNormalizedTitle(Long hiringPostId, String normalizedTitle);

    boolean existsByHiringPostIdAndNormalizedTitle(Long hiringPostId, String normalizedTitle);

    Optional<HiringOpportunity> findByJobId(Long jobId);

    Page<HiringOpportunity> findAllByOrderByCreatedAtDesc(Pageable pageable);

    List<HiringOpportunity> findAllByOrderByCreatedAtDesc();

    List<HiringOpportunity> findBySourceOrderByCreatedAtDesc(JobSource source);

    @Query("SELECT o FROM HiringOpportunity o " +
            "JOIN FETCH o.hiringPost p " +
            "LEFT JOIN FETCH o.recruiterContact r " +
            "LEFT JOIN FETCH o.job j " +
            "WHERE o.hiringPost.id = :postId " +
            "ORDER BY o.id ASC")
    List<HiringOpportunity> findDetailedByPostId(@Param("postId") Long postId);

    @Query("SELECT o FROM HiringOpportunity o " +
            "JOIN FETCH o.hiringPost p " +
            "LEFT JOIN FETCH o.recruiterContact r " +
            "LEFT JOIN FETCH o.job j " +
            "ORDER BY o.createdAt DESC")
    List<HiringOpportunity> findAllDetailedOrderByCreatedAtDesc();
}
