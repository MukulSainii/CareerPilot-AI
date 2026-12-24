package com.jobagent.service;

import com.jobagent.dto.ApplicationResponse;
import com.jobagent.dto.DashboardSummaryResponse;
import com.jobagent.entity.User;
import com.jobagent.entity.UserPreference;
import com.jobagent.entity.enums.ApplicationStatus;
import com.jobagent.repository.ApplicationRepository;
import com.jobagent.repository.JobAnalysisRepository;
import com.jobagent.repository.JobRepository;
import com.jobagent.repository.ResumeRepository;
import com.jobagent.repository.UserPreferenceRepository;
import com.jobagent.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ApplicationTrackingService {

    private static final String DEFAULT_USER_EMAIL = "candidate@local.jobagent";
    private static final int DEFAULT_MIN_MATCH_SCORE = 70;

    private final JobRepository jobRepository;
    private final JobAnalysisRepository jobAnalysisRepository;
    private final ApplicationRepository applicationRepository;
    private final ResumeRepository resumeRepository;
    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final ApplicationPreparationService preparationService;

    public ApplicationTrackingService(
            JobRepository jobRepository,
            JobAnalysisRepository jobAnalysisRepository,
            ApplicationRepository applicationRepository,
            ResumeRepository resumeRepository,
            UserRepository userRepository,
            UserPreferenceRepository preferenceRepository,
            ApplicationPreparationService preparationService) {
        this.jobRepository = jobRepository;
        this.jobAnalysisRepository = jobAnalysisRepository;
        this.applicationRepository = applicationRepository;
        this.resumeRepository = resumeRepository;
        this.userRepository = userRepository;
        this.preferenceRepository = preferenceRepository;
        this.preparationService = preparationService;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getDashboardSummary() {
        int minScore = resolveMinimumMatchScore();
        long totalJobs = jobRepository.count();
        long matchingJobs = jobAnalysisRepository.countByMatchScoreGreaterThanEqual(minScore);
        long pendingApprovals = applicationRepository.countByApplicationStatus(ApplicationStatus.PENDING_APPROVAL);
        long approved = applicationRepository.countByApplicationStatus(ApplicationStatus.APPROVED);
        long applied = applicationRepository.countByApplicationStatus(ApplicationStatus.APPLIED);
        long rejected = applicationRepository.countByApplicationStatus(ApplicationStatus.REJECTED);
        long totalResumes = resumeRepository.count();
        long shortlisted = Math.max(matchingJobs, pendingApprovals + approved + applied);

        return new DashboardSummaryResponse(
                totalJobs,
                matchingJobs,
                shortlisted,
                pendingApprovals,
                applied,
                rejected,
                totalResumes,
                minScore
        );
    }

    @Transactional(readOnly = true)
    public String exportApplicationsAsCsv() {
        List<ApplicationResponse> applications = preparationService.listAllApplications();
        StringBuilder csv = new StringBuilder();
        csv.append("ID,Company,Job Title,Location,Match Score,Application Status,Approval Status,Version,Resume,Applied At,Submission Reference,Job URL\n");

        for (ApplicationResponse app : applications) {
            csv.append(escapeCsv(app.id())).append(',')
                    .append(escapeCsv(app.companyName())).append(',')
                    .append(escapeCsv(app.jobTitle())).append(',')
                    .append(escapeCsv(app.location())).append(',')
                    .append(escapeCsv(app.matchScore())).append(',')
                    .append(escapeCsv(app.applicationStatus())).append(',')
                    .append(escapeCsv(app.approvalStatus())).append(',')
                    .append(escapeCsv(app.applicationVersion())).append(',')
                    .append(escapeCsv(app.resumeFileName())).append(',')
                    .append(escapeCsv(app.appliedAt())).append(',')
                    .append(escapeCsv(app.submissionReference())).append(',')
                    .append(escapeCsv(app.jobUrl()))
                    .append('\n');
        }
        return csv.toString();
    }

    private int resolveMinimumMatchScore() {
        User user = userRepository.findByEmail(DEFAULT_USER_EMAIL).orElse(null);
        if (user == null) {
            return DEFAULT_MIN_MATCH_SCORE;
        }
        return preferenceRepository.findByUserId(user.getId())
                .map(UserPreference::getMinimumMatchScore)
                .orElse(DEFAULT_MIN_MATCH_SCORE);
    }

    private String escapeCsv(Object value) {
        if (value == null) {
            return "";
        }
        String text = String.valueOf(value);
        // Mitigate CSV formula injection for spreadsheet apps
        if (!text.isEmpty() && (text.startsWith("=") || text.startsWith("+")
                || text.startsWith("-") || text.startsWith("@"))) {
            text = "'" + text;
        }
        boolean needsQuotes = text.contains(",") || text.contains("\"")
                || text.contains("\n") || text.contains("\r");
        if (needsQuotes) {
            return "\"" + text.replace("\"", "\"\"") + "\"";
        }
        return text;
    }
}
