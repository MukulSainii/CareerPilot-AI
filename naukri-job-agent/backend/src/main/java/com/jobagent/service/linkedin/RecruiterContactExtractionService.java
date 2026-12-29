package com.jobagent.service.linkedin;

import com.jobagent.entity.HiringPost;
import com.jobagent.entity.RecruiterContact;
import com.jobagent.entity.enums.JobSource;
import com.jobagent.repository.RecruiterContactRepository;
import com.jobagent.util.LinkedInPostExtractionUtil;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Extracts and validates publicly visible recruiter contact details from hiring posts.
 * CRITICAL: Never invents emails or phone numbers, never infers contact info from names/companies,
 * and strictly preserves linkage to the original source post URL.
 */
@Service
public class RecruiterContactExtractionService {

    private final RecruiterContactRepository recruiterContactRepository;

    public RecruiterContactExtractionService(RecruiterContactRepository recruiterContactRepository) {
        this.recruiterContactRepository = recruiterContactRepository;
    }

    @Transactional
    public RecruiterContact extractAndSaveContact(
            HiringPost post,
            String nameHint,
            String designationHint,
            String companyHint,
            String profileUrlHint,
            String emailHint,
            String phoneHint) {

        String rawEmail = firstNonBlank(emailHint, LinkedInPostExtractionUtil.extractFirstPublicEmail(post.getContent()));
        String validEmail = null;
        boolean emailValid = false;
        if (rawEmail != null && LinkedInPostExtractionUtil.isValidEmail(rawEmail.trim())) {
            validEmail = rawEmail.trim().toLowerCase();
            emailValid = true;
        }

        String rawPhone = firstNonBlank(phoneHint, LinkedInPostExtractionUtil.extractFirstPublicPhone(post.getContent()));
        String validPhone = null;
        boolean phoneValid = false;
        if (rawPhone != null && LinkedInPostExtractionUtil.isValidPhone(rawPhone.trim())) {
            validPhone = rawPhone.trim();
            phoneValid = true;
        }

        String name = firstNonBlank(nameHint, post.getAuthorName());
        String designation = firstNonBlank(designationHint, post.getAuthorDesignation());
        String company = firstNonBlank(companyHint, post.getCompanyName());
        String rawProfileUrl = firstNonBlank(profileUrlHint, post.getAuthorProfileUrl());
        String profileUrl = (rawProfileUrl != null && LinkedInPostExtractionUtil.isValidLinkedInProfileUrl(rawProfileUrl))
                ? LinkedInPostExtractionUtil.normalizeUrl(rawProfileUrl)
                : null;

        // Do not create an empty recruiter record when nothing is publicly present
        if (name == null && validEmail == null && validPhone == null && profileUrl == null) {
            return null;
        }

        // Avoid duplicate recruiter contacts when email or profile URL already exists
        RecruiterContact contact = findExisting(validEmail, profileUrl, validPhone);
        if (contact == null) {
            contact = new RecruiterContact();
            contact.setSource(post.getSource() != null ? post.getSource() : JobSource.LINKEDIN);
        }

        if (contact.getName() == null && name != null) {
            contact.setName(truncate(name, 255));
        }
        if (contact.getDesignation() == null && designation != null) {
            contact.setDesignation(truncate(designation, 255));
        }
        if (contact.getCompanyName() == null && company != null) {
            contact.setCompanyName(truncate(company, 255));
        }
        if (contact.getLinkedinProfileUrl() == null && profileUrl != null) {
            contact.setLinkedinProfileUrl(truncate(profileUrl, 1024));
        }
        if (validEmail != null) {
            contact.setEmail(validEmail);
            contact.setEmailValid(emailValid);
        }
        if (validPhone != null) {
            contact.setPhone(truncate(validPhone, 50));
            contact.setPhoneValid(phoneValid);
        }
        if (contact.getSourcePostUrl() == null && post.getPostUrl() != null) {
            contact.setSourcePostUrl(truncate(post.getPostUrl(), 1024));
        }

        return recruiterContactRepository.save(contact);
    }

    private RecruiterContact findExisting(String validEmail, String profileUrl, String validPhone) {
        if (validEmail != null) {
            var byEmail = recruiterContactRepository.findFirstByEmailIgnoreCase(validEmail);
            if (byEmail.isPresent()) return byEmail.get();
        }
        if (profileUrl != null) {
            var byProfile = recruiterContactRepository.findFirstByLinkedinProfileUrlIgnoreCase(profileUrl);
            if (byProfile.isPresent()) return byProfile.get();
        }
        if (validPhone != null) {
            var byPhone = recruiterContactRepository.findFirstByPhone(validPhone);
            if (byPhone.isPresent()) return byPhone.get();
        }
        return null;
    }

    private String firstNonBlank(String primary, String fallback) {
        if (primary != null && !primary.isBlank()) {
            return primary.trim();
        }
        return (fallback != null && !fallback.isBlank()) ? fallback.trim() : null;
    }

    private String truncate(String value, int maxLen) {
        return value.length() > maxLen ? value.substring(0, maxLen) : value;
    }
}
