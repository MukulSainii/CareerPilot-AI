package com.jobagent.controller;

import com.jobagent.dto.JobAnalysisResponse;
import com.jobagent.service.JobAnalysisService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
public class AnalysisController {

    private final JobAnalysisService jobAnalysisService;

    public AnalysisController(JobAnalysisService jobAnalysisService) {
        this.jobAnalysisService = jobAnalysisService;
    }

    @PostMapping("/jobs/{id}/analyze")
    public ResponseEntity<JobAnalysisResponse> analyzeJob(
            @PathVariable Long id,
            @RequestParam(required = false) Long resumeId) {
        return ResponseEntity.ok(jobAnalysisService.analyzeJob(id, resumeId));
    }

    @GetMapping("/jobs/{id}/analysis")
    public ResponseEntity<JobAnalysisResponse> getLatestAnalysis(@PathVariable Long id) {
        return ResponseEntity.ok(jobAnalysisService.getLatestAnalysisForJob(id));
    }

    @GetMapping("/analyses")
    public ResponseEntity<List<JobAnalysisResponse>> listAnalyses() {
        return ResponseEntity.ok(jobAnalysisService.listAllAnalyses());
    }
}
