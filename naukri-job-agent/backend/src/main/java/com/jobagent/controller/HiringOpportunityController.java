package com.jobagent.controller;

import com.jobagent.dto.HiringOpportunityResponse;
import com.jobagent.entity.enums.LinkedInContentType;
import com.jobagent.service.linkedin.LinkedInSearchService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/linkedin/opportunities")
public class HiringOpportunityController {

    private final LinkedInSearchService linkedInSearchService;

    public HiringOpportunityController(LinkedInSearchService linkedInSearchService) {
        this.linkedInSearchService = linkedInSearchService;
    }

    @GetMapping
    public ResponseEntity<List<HiringOpportunityResponse>> listOpportunities(
            @RequestParam(required = false) String title,
            @RequestParam(required = false) String company,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) Integer experienceMin,
            @RequestParam(required = false) Integer experienceMax,
            @RequestParam(required = false) Integer postedWithinDays,
            @RequestParam(required = false) Boolean shortlistedOnly,
            @RequestParam(required = false) LinkedInContentType contentType) {
        return ResponseEntity.ok(linkedInSearchService.listOpportunities(
                title, company, location, experienceMin, experienceMax, postedWithinDays, shortlistedOnly, contentType
        ));
    }

    @PatchMapping("/{id}/shortlist")
    public ResponseEntity<HiringOpportunityResponse> toggleShortlist(
            @PathVariable Long id,
            @RequestParam(required = false) Boolean shortlisted) {
        return ResponseEntity.ok(linkedInSearchService.toggleShortlist(id, shortlisted));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteOpportunity(@PathVariable Long id) {
        linkedInSearchService.deleteOpportunity(id);
        return ResponseEntity.noContent().build();
    }
}
