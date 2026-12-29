package com.jobagent.controller;

import com.jobagent.dto.HiringPostAnalysisResponse;
import com.jobagent.dto.HiringPostResponse;
import com.jobagent.dto.LinkedInPostImportRequest;
import com.jobagent.dto.LinkedInSearchConfigurationRequest;
import com.jobagent.dto.LinkedInSearchConfigurationResponse;
import com.jobagent.dto.LinkedInSearchExecutionResponse;
import com.jobagent.dto.LinkedInSearchRequest;
import com.jobagent.dto.RecruiterContactResponse;
import com.jobagent.dto.SourceCapabilitiesResponse;
import com.jobagent.entity.enums.LinkedInContentType;
import com.jobagent.service.linkedin.LinkedInSearchService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/linkedin")
public class LinkedInSearchController {

    private final LinkedInSearchService linkedInSearchService;

    public LinkedInSearchController(LinkedInSearchService linkedInSearchService) {
        this.linkedInSearchService = linkedInSearchService;
    }

    @GetMapping("/capabilities")
    public ResponseEntity<SourceCapabilitiesResponse> getCapabilities() {
        return ResponseEntity.ok(linkedInSearchService.getCapabilities());
    }

    @PostMapping("/search")
    public ResponseEntity<LinkedInSearchExecutionResponse> searchHiringPosts(
            @Valid @RequestBody LinkedInSearchRequest request) {
        return ResponseEntity.ok(linkedInSearchService.executeSearch(request));
    }

    @PostMapping("/executions/{executionId}/cancel")
    public ResponseEntity<LinkedInSearchExecutionResponse> cancelSearch(@PathVariable String executionId) {
        return ResponseEntity.ok(linkedInSearchService.cancelExecution(executionId));
    }

    @GetMapping("/executions")
    public ResponseEntity<List<LinkedInSearchExecutionResponse>> listExecutions() {
        return ResponseEntity.ok(linkedInSearchService.listRecentExecutions());
    }

    @PostMapping("/posts/import")
    public ResponseEntity<HiringPostResponse> importPublicPost(
            @Valid @RequestBody LinkedInPostImportRequest request) {
        HiringPostResponse created = linkedInSearchService.importPublicPost(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/posts")
    public ResponseEntity<List<HiringPostResponse>> listPosts(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) Integer postedWithinDays,
            @RequestParam(required = false) LinkedInContentType contentType) {
        return ResponseEntity.ok(linkedInSearchService.listPosts(query, postedWithinDays, contentType));
    }

    @GetMapping("/posts/{id}")
    public ResponseEntity<HiringPostResponse> getPost(@PathVariable Long id) {
        return ResponseEntity.ok(linkedInSearchService.getPostById(id));
    }

    @PostMapping("/posts/{id}/analyze")
    public ResponseEntity<HiringPostAnalysisResponse> analyzePost(@PathVariable Long id) {
        return ResponseEntity.ok(linkedInSearchService.analyzePost(id));
    }

    @GetMapping("/recruiters")
    public ResponseEntity<List<RecruiterContactResponse>> listRecruiters(
            @RequestParam(required = false) String company,
            @RequestParam(required = false) Boolean hasEmail) {
        return ResponseEntity.ok(linkedInSearchService.listRecruiters(company, hasEmail));
    }

    @PostMapping("/search-configurations")
    public ResponseEntity<LinkedInSearchConfigurationResponse> saveConfiguration(
            @Valid @RequestBody LinkedInSearchConfigurationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(linkedInSearchService.saveConfiguration(request));
    }

    @GetMapping("/search-configurations")
    public ResponseEntity<List<LinkedInSearchConfigurationResponse>> listConfigurations() {
        return ResponseEntity.ok(linkedInSearchService.listConfigurations());
    }

    @DeleteMapping("/search-configurations/{id}")
    public ResponseEntity<Void> deleteConfiguration(@PathVariable Long id) {
        linkedInSearchService.deleteConfiguration(id);
        return ResponseEntity.noContent().build();
    }
}
