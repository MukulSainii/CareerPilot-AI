package com.jobagent;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class JobAgentApplicationTests {

    @Test
    void contextLoads() {
        // Verifies Spring Boot context, JPA, and Flyway baseline migration start cleanly.
    }
}
