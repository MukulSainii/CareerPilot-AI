package com.jobagent.ai;

import com.jobagent.dto.HiringPostAnalysisResponse;
import com.jobagent.entity.enums.WorkMode;
import com.jobagent.exception.AiProcessingException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class HiringPostAnalysisParserTest {

    private final AiResponseParser parser = new AiResponseParser();

    @Test
    void parsesValidMultiPositionHiringPostAnalysisJson() {
        String raw = """
                ```json
                {
                  "genuineHiringOpportunity": true,
                  "hiringSummary": "CloudCorp is hiring Java and Spring Boot developers in Pune.",
                  "positions": [
                    {
                      "jobTitle": "Java Developer",
                      "companyName": "CloudCorp",
                      "location": "Pune",
                      "requiredMinExperience": 3,
                      "requiredMaxExperience": 5,
                      "employmentType": "Full-time",
                      "workMode": "HYBRID",
                      "salaryText": "15-20 LPA",
                      "requiredSkills": ["Java", "Spring Boot"],
                      "summary": "Backend Java role",
                      "confidence": 0.92
                    },
                    {
                      "jobTitle": "Java Full Stack Developer",
                      "companyName": "CloudCorp",
                      "location": "Remote",
                      "requiredMinExperience": 4,
                      "requiredMaxExperience": 6,
                      "employmentType": "Full-time",
                      "workMode": "REMOTE",
                      "salaryText": null,
                      "requiredSkills": ["Java", "React"],
                      "summary": "Full stack role",
                      "confidence": 0.85
                    }
                  ],
                  "recruiter": {
                    "name": "Priya Sharma",
                    "designation": "Senior Technical Recruiter",
                    "companyName": "CloudCorp",
                    "linkedinProfileUrl": "https://www.linkedin.com/in/priyasharma",
                    "email": "priya@cloudcorp.in",
                    "phone": null
                  },
                  "missingOrAmbiguousInfo": ["Phone number not provided"],
                  "confidenceScores": {
                    "overall": 0.9,
                    "experience": 0.88
                  }
                }
                ```
                """;

        HiringPostAnalysisResponse res = parser.parseHiringPostAnalysis(10L, raw);
        assertThat(res.hiringPostId()).isEqualTo(10L);
        assertThat(res.genuineHiringOpportunity()).isTrue();
        assertThat(res.positions()).hasSize(2);
        assertThat(res.positions().get(0).workMode()).isEqualTo(WorkMode.HYBRID);
        assertThat(res.positions().get(1).workMode()).isEqualTo(WorkMode.REMOTE);
        assertThat(res.recruiter().email()).isEqualTo("priya@cloudcorp.in");
        assertThat(res.recruiter().phone()).isNull();
        assertThat(res.confidenceScores()).containsEntry("overall", 0.9);
    }

    @Test
    void rejectsInvalidHiringPostAnalysisExperienceRangeAndMalformedJson() {
        assertThatThrownBy(() -> parser.parseHiringPostAnalysis(1L, "not json"))
                .isInstanceOf(AiProcessingException.class);

        String badExp = """
                {
                  "genuineHiringOpportunity": true,
                  "hiringSummary": "Invalid range test",
                  "positions": [
                    {
                      "jobTitle": "Java Developer",
                      "requiredMinExperience": 7,
                      "requiredMaxExperience": 2
                    }
                  ]
                }
                """;
        assertThatThrownBy(() -> parser.parseHiringPostAnalysis(1L, badExp))
                .isInstanceOf(AiProcessingException.class);
    }
}
