package com.jobagent.controller;

import com.jobagent.browser.BrowserAutomationService.ManualLoginResult;
import com.jobagent.dto.BatchDeleteJobsRequest;
import com.jobagent.dto.BatchDeleteResponse;
import com.jobagent.dto.JobImportRequest;
import com.jobagent.dto.JobResponse;
import com.jobagent.dto.JobSearchRequest;
import com.jobagent.dto.JobSearchResponse;
import com.jobagent.entity.enums.JobSource;
import com.jobagent.service.JobSearchService;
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
@RequestMapping("/api/jobs")
public class JobController {

    private final JobSearchService jobSearchService;

    public JobController(JobSearchService jobSearchService) {
        this.jobSearchService = jobSearchService;
    }

    @GetMapping
    public ResponseEntity<List<JobResponse>> listJobs(
            @RequestParam(required = false) String title,
            @RequestParam(required = false) String company,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) Integer experience,
            @RequestParam(required = false) JobSource source,
            @RequestParam(required = false) Integer postedWithinDays) {
        return ResponseEntity.ok(
                jobSearchService.listJobs(title, company, location, experience, source, postedWithinDays)
        );
    }

    @PostMapping("/import")
    public ResponseEntity<JobResponse> importJob(@Valid @RequestBody JobImportRequest request) {
        JobResponse created = jobSearchService.importJob(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/search")
    public ResponseEntity<JobSearchResponse> searchJobs(@Valid @RequestBody JobSearchRequest request) {
        return ResponseEntity.ok(jobSearchService.searchJobs(request));
    }

    @PostMapping("/browser-login")
    public ResponseEntity<ManualLoginResult> openManualLoginSession() {
        return ResponseEntity.accepted().body(jobSearchService.openManualLoginSession());
    }

    @GetMapping("/{id}")
    public ResponseEntity<JobResponse> getJob(@PathVariable Long id) {
        return ResponseEntity.ok(jobSearchService.getJobById(id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteJob(@PathVariable Long id) {
        jobSearchService.deleteJob(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/batch-delete")
    public ResponseEntity<BatchDeleteResponse> deleteJobsBatch(
            @Valid @RequestBody BatchDeleteJobsRequest request) {
        return ResponseEntity.ok(jobSearchService.deleteJobsBatch(request.jobIds()));
    }
}
