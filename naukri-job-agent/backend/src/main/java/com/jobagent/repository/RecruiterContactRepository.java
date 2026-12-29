package com.jobagent.repository;

import com.jobagent.entity.RecruiterContact;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RecruiterContactRepository extends JpaRepository<RecruiterContact, Long> {

    Optional<RecruiterContact> findFirstByEmailIgnoreCase(String email);

    Optional<RecruiterContact> findFirstByLinkedinProfileUrlIgnoreCase(String linkedinProfileUrl);

    Optional<RecruiterContact> findFirstByPhone(String phone);

    List<RecruiterContact> findByCompanyNameContainingIgnoreCase(String companyName);

    Page<RecruiterContact> findAllByOrderByCreatedAtDesc(Pageable pageable);

    List<RecruiterContact> findAllByOrderByCreatedAtDesc();
}
