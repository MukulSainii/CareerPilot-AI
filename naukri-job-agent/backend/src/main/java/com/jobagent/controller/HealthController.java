package com.jobagent.controller;

import com.jobagent.dto.HealthResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.SQLException;
import java.time.Instant;

@RestController
@RequestMapping("/api")
public class HealthController {

    private static final Logger log = LoggerFactory.getLogger(HealthController.class);

    private final DataSource dataSource;
    private final String applicationName;
    private final String applicationVersion;

    public HealthController(
            DataSource dataSource,
            @Value("${spring.application.name:naukri-job-agent-backend}") String applicationName,
            @Value("${app.version:0.1.0-SNAPSHOT}") String applicationVersion) {
        this.dataSource = dataSource;
        this.applicationName = applicationName;
        this.applicationVersion = applicationVersion;
    }

    @GetMapping("/health")
    public ResponseEntity<HealthResponse> health() {
        String dbStatus = "DOWN";
        String dbProduct = "UNKNOWN";

        try (Connection connection = dataSource.getConnection()) {
            if (connection.isValid(2)) {
                dbStatus = "UP";
                DatabaseMetaData metaData = connection.getMetaData();
                dbProduct = metaData.getDatabaseProductName() + " " + metaData.getDatabaseProductVersion();
            }
        } catch (SQLException ex) {
            log.warn("Database health check failed: {}", ex.getMessage());
        }

        HealthResponse response = new HealthResponse(
                "UP",
                applicationName,
                applicationVersion,
                dbStatus,
                dbProduct,
                Instant.now()
        );
        return ResponseEntity.ok(response);
    }
}
