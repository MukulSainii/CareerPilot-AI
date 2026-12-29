package com.jobagent.service.linkedin;

import com.jobagent.dto.LinkedInSearchFilter;
import com.jobagent.dto.SourceCapabilitiesResponse;
import com.jobagent.entity.HiringOpportunity;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;
import java.util.Locale;

/**
 * Abstraction over job discovery sources (Naukri, LinkedIn providers, etc.).
 * Reports explicit source capabilities and applies post-extraction filtering
 * for attributes that a source API cannot filter natively (e.g., candidate experience).
 */
@Service
public class JobSourceIntegrationService {

    private final List<LinkedInPostSearchProvider> linkedInProviders;

    public JobSourceIntegrationService(List<LinkedInPostSearchProvider> linkedInProviders) {
        this.linkedInProviders = linkedInProviders;
    }

    public LinkedInPostSearchProvider getActiveLinkedInProvider() {
        return linkedInProviders.stream()
                .filter(LinkedInPostSearchProvider::isConfigured)
                .findFirst()
                .orElseGet(() -> linkedInProviders.getFirst());
    }

    public SourceCapabilitiesResponse getLinkedInCapabilities() {
        return getActiveLinkedInProvider().getCapabilities();
    }

    public boolean matchesExperienceRange(HiringOpportunity opp, Integer minFilter, Integer maxFilter) {
        if (minFilter == null && maxFilter == null) {
            return true;
        }
        Integer oppMin = opp.getExperienceMin();
        Integer oppMax = opp.getExperienceMax();
        // Keep opportunities where experience wasn't specified? Better: if filter is active, exclude clearly out-of-range
        if (oppMin == null && oppMax == null) {
            return false;
        }
        int effOppMin = oppMin != null ? oppMin : 0;
        int effOppMax = oppMax != null ? oppMax : effOppMin;
        if (minFilter != null && effOppMax < minFilter) {
            return false;
        }
        if (maxFilter != null && effOppMin > maxFilter) {
            return false;
        }
        return true;
    }

    public boolean matchesLocations(HiringOpportunity opp, List<String> locations) {
        if (locations == null || locations.isEmpty()) {
            return true;
        }
        List<String> specific = locations.stream()
                .filter(l -> l != null && !l.isBlank() && !l.equalsIgnoreCase("India"))
                .map(l -> l.trim().toLowerCase(Locale.ROOT))
                .toList();
        if (specific.isEmpty()) {
            return true;
        }
        String oppLoc = opp.getLocation() == null ? "" : opp.getLocation().toLowerCase(Locale.ROOT);
        for (String loc : specific) {
            if (oppLoc.contains(loc)) {
                return true;
            }
            if (loc.equals("bangalore") && oppLoc.contains("bengaluru")) return true;
            if (loc.equals("gurgaon") && oppLoc.contains("gurugram")) return true;
            if (loc.equals("delhi ncr") && (oppLoc.contains("delhi") || oppLoc.contains("noida") || oppLoc.contains("gurgaon") || oppLoc.contains("gurugram"))) {
                return true;
            }
        }
        return false;
    }

    public boolean matchesPostedWithinDays(HiringOpportunity opp, Integer postedWithinDays) {
        if (postedWithinDays == null || postedWithinDays <= 0) {
            return true;
        }
        if (opp.getPostedDate() == null) {
            return false;
        }
        return !opp.getPostedDate().isBefore(LocalDate.now().minusDays(postedWithinDays));
    }

    public boolean matchesFilter(HiringOpportunity opp, LinkedInSearchFilter filter) {
        if (filter == null) {
            return true;
        }
        return matchesLocations(opp, filter.locations())
                && matchesExperienceRange(opp, filter.experienceMin(), filter.experienceMax());
    }
}
