package com.jobagent.service.linkedin;

import com.jobagent.entity.Resume;
import com.jobagent.entity.User;
import com.jobagent.entity.enums.ResumeType;
import com.jobagent.repository.ResumeRepository;
import com.jobagent.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class LinkedInControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ResumeRepository resumeRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void capabilitiesAndUnconfiguredSearchBehaveHonestly() throws Exception {
        mockMvc.perform(get("/api/linkedin/capabilities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.supportsSearchTypePosts").value(true))
                .andExpect(jsonPath("$.supportsSearchTypeJobs").value(true))
                .andExpect(jsonPath("$.supportsSearchTypeGroups").value(true))
                .andExpect(jsonPath("$.supportedContentTypes.length()").value(4))
                .andExpect(jsonPath("$.supportsNativeExperienceFilter").value(false))
                .andExpect(jsonPath("$.experienceAppliedAsPostFilter").value(true));

        String searchPayload = """
                {
                  "booleanQuery": "(\\"Java Developer\\" OR \\"Spring Boot Developer\\") AND Hiring",
                  "filter": {
                    "searchType": "POSTS",
                    "datePosted": "PAST_WEEK",
                    "postedBy": "ANYONE",
                    "locations": ["India", "Pune"],
                    "experienceMin": 3,
                    "experienceMax": 5
                  }
                }
                """;
        mockMvc.perform(post("/api/linkedin/search")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(searchPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("NOT_CONFIGURED"))
                .andExpect(jsonPath("$.totalDiscovered").value(0));
    }

    @Test
    void importsMultiPositionPostPreventsDuplicatesMatchesResumeAndPreparesManualReviewOnly() throws Exception {
        // Seed a resume for existing resume matching integration
        User user = userRepository.findByEmail("candidate@local.jobagent").orElseThrow();
        Resume resume = new Resume();
        resume.setUser(user);
        resume.setOriginalFileName("candidate.pdf");
        resume.setStoredFilePath("documents/original-resumes/candidate.pdf");
        resume.setExtractedText("Experienced Java Full Stack Developer skilled in Java, Spring Boot, Microservices, React, MySQL, REST API.");
        resume.setResumeType(ResumeType.PDF);
        resume.setIsOriginal(true);
        resumeRepository.saveAndFlush(resume);

        String importPayload = """
                {
                  "postUrl": "https://www.linkedin.com/posts/priya_hiring-activity-7299999999999999999-test?utm_source=share",
                  "content": "We are hiring urgently at CloudNova Technologies in Pune (Hybrid)!\\n1. Java Full Stack Developer\\n2. Spring Boot Developer\\nExperience: 3-5 years\\nSkills: Java, Spring Boot, Microservices, React, MySQL\\nShare your resume to talent@cloudnova.in",
                  "postedDate": "2026-12-28",
                  "authorName": "Priya Nair",
                  "authorProfileUrl": "https://www.linkedin.com/in/priyanair-ta",
                  "authorDesignation": "Technical Recruiter",
                  "companyName": "CloudNova Technologies",
                  "runAiAnalysis": true
                }
                """;

        MvcResult importRes = mockMvc.perform(post("/api/linkedin/posts/import")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(importPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.source").value("LINKEDIN"))
                .andExpect(jsonPath("$.isGenuineHiring").value(true))
                .andExpect(jsonPath("$.opportunities.length()").value(2))
                .andExpect(jsonPath("$.opportunities[0].recruiter.email").value("talent@cloudnova.in"))
                .andExpect(jsonPath("$.opportunities[0].recruiter.phone").isEmpty())
                .andReturn();

        JsonNode createdPost = objectMapper.readTree(importRes.getResponse().getContentAsString());
        long postId = createdPost.get("id").asLong();
        long oppId = createdPost.get("opportunities").get(0).get("id").asLong();
        long jobId = createdPost.get("opportunities").get(0).get("jobId").asLong();

        // Duplicate post with different query string is blocked (409 Conflict)
        mockMvc.perform(post("/api/linkedin/posts/import")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(importPayload.replace("utm_source=share", "utm_source=copy")))
                .andExpect(status().isConflict());

        // Existing resume matching endpoint works directly with LinkedIn opportunity's linked job
        mockMvc.perform(post("/api/jobs/{jobId}/analyze", jobId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.matchScore").isNumber())
                .andExpect(jsonPath("$.matchingSkills").isArray());

        // Filter LinkedIn opportunities by experience & location
        mockMvc.perform(get("/api/linkedin/opportunities")
                        .param("location", "Pune")
                        .param("experienceMin", "3")
                        .param("experienceMax", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[?(@.jobId == " + jobId + ")].matchScore").value(100));

        // Out-of-range experience filter returns empty
        mockMvc.perform(get("/api/linkedin/opportunities")
                        .param("experienceMin", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        // Shortlist toggle works
        mockMvc.perform(patch("/api/linkedin/opportunities/{id}/shortlist", oppId)
                        .param("shortlisted", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shortlisted").value(true));

        // Recruiter endpoint returns extracted public contact
        mockMvc.perform(get("/api/linkedin/recruiters")
                        .param("hasEmail", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].email").value("talent@cloudnova.in"))
                .andExpect(jsonPath("$[0].emailValid").value(true));

        // Re-analyze post endpoint works
        mockMvc.perform(post("/api/linkedin/posts/{id}/analyze", postId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.genuineHiringOpportunity").value(true));

        // Preparing application for LinkedIn job MUST resolve to EXTERNAL_WEBSITE (no auto-apply)
        MvcResult prepRes = mockMvc.perform(post("/api/applications/prepare")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "jobId": %d }
                                """.formatted(jobId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.applicationType").value("EXTERNAL_WEBSITE"))
                .andExpect(jsonPath("$.applicationStatus").value("PENDING_APPROVAL"))
                .andReturn();
        assertThat(prepRes.getResponse().getContentAsString()).contains("PENDING_APPROVAL");
    }

    @Test
    void savedSearchConfigurationCrudWorksAndValidatesRange() throws Exception {
        // Default seeded configuration exists
        mockMvc.perform(get("/api/linkedin/search-configurations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].booleanQuery").isString());

        // Reject invalid experience range
        mockMvc.perform(post("/api/linkedin/search-configurations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Bad Range",
                                  "booleanQuery": "Java AND Hiring",
                                  "experienceMin": 8,
                                  "experienceMax": 2
                                }
                                """))
                .andExpect(status().isBadRequest());

        // Create and delete custom configuration
        MvcResult created = mockMvc.perform(post("/api/linkedin/search-configurations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Pune Spring Boot",
                                  "booleanQuery": "\\"Spring Boot\\" AND Pune AND Hiring",
                                  "locations": ["Pune", "Remote"],
                                  "experienceMin": 3,
                                  "experienceMax": 5
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Pune Spring Boot"))
                .andReturn();

        long cfgId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();
        mockMvc.perform(delete("/api/linkedin/search-configurations/{id}", cfgId))
                .andExpect(status().isNoContent());
    }

    @Test
    void filtersLinkedInResultsByContentTypeAllJobsPostsAndGroups() throws Exception {
        String jobPayload = """
                {
                  "postUrl": "https://in.linkedin.com/jobs/view/java-developer-at-evtaar-9988776655",
                  "content": "Evtaar hiring Java Developer (Spring Boot) in Pune. Experience: 3-5 years.",
                  "companyName": "Evtaar",
                  "runAiAnalysis": false
                }
                """;
        String postPayload = """
                {
                  "postUrl": "https://www.linkedin.com/posts/demo_java-activity-7399999999999999999-test",
                  "content": "We are hiring a Spring Boot Developer in Bangalore! Drop CV at hr@demo.in",
                  "authorName": "Riya Mehta",
                  "runAiAnalysis": false
                }
                """;
        String groupPayload = """
                {
                  "postUrl": "https://www.linkedin.com/groups/55443322/",
                  "content": "Java & Spring Boot Developers India | LinkedIn\\nCommunity group for Java hiring updates and openings.",
                  "runAiAnalysis": false
                }
                """;

        mockMvc.perform(post("/api/linkedin/posts/import").contentType(MediaType.APPLICATION_JSON).content(jobPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.contentType").value("JOBS"));

        mockMvc.perform(post("/api/linkedin/posts/import").contentType(MediaType.APPLICATION_JSON).content(postPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.contentType").value("POSTS"));

        mockMvc.perform(post("/api/linkedin/posts/import").contentType(MediaType.APPLICATION_JSON).content(groupPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.contentType").value("GROUPS"))
                .andExpect(jsonPath("$.opportunities[0].jobId").isEmpty());

        // ALL (and omitted param for backward compatibility) returns all 3 types
        mockMvc.perform(get("/api/linkedin/opportunities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));
        mockMvc.perform(get("/api/linkedin/opportunities").param("contentType", "ALL"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));

        // JOBS returns only job listing
        mockMvc.perform(get("/api/linkedin/opportunities").param("contentType", "JOBS"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].contentType").value("JOBS"));

        // POSTS returns only post
        mockMvc.perform(get("/api/linkedin/opportunities").param("contentType", "POSTS"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].contentType").value("POSTS"));

        // GROUPS returns only group
        mockMvc.perform(get("/api/linkedin/opportunities").param("contentType", "GROUPS"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].contentType").value("GROUPS"));

        // /api/linkedin/posts also filters by contentType
        mockMvc.perform(get("/api/linkedin/posts").param("contentType", "GROUPS"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].contentType").value("GROUPS"));
    }

    @Test
    void deletesLinkedInOpportunityAndCleansUpOrphanPost() throws Exception {
        String importPayload = """
                {
                  "postUrl": "https://www.linkedin.com/posts/dead_post-activity-7543308476161314817-ZlC1",
                  "content": "Hiring Java Developer in Pune. Experience: 2-4 years.",
                  "authorName": "Test Recruiter",
                  "runAiAnalysis": false
                }
                """;
        MvcResult created = mockMvc.perform(post("/api/linkedin/posts/import")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(importPayload))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode root = objectMapper.readTree(created.getResponse().getContentAsString());
        long postId = root.get("id").asLong();
        long oppId = root.get("opportunities").get(0).get("id").asLong();
        long jobId = root.get("opportunities").get(0).get("jobId").asLong();

        mockMvc.perform(delete("/api/linkedin/opportunities/{id}", oppId))
                .andExpect(status().isNoContent());

        // Opportunity, linked job, and orphan post are all removed
        mockMvc.perform(get("/api/linkedin/opportunities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(get("/api/linkedin/posts/{id}", postId))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/jobs/{id}", jobId))
                .andExpect(status().isNotFound());
    }
}
