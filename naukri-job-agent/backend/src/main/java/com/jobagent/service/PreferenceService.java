package com.jobagent.service;

import com.jobagent.dto.PreferenceDto;
import com.jobagent.entity.User;
import com.jobagent.entity.UserPreference;
import com.jobagent.exception.ResourceNotFoundException;
import com.jobagent.repository.UserPreferenceRepository;
import com.jobagent.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class PreferenceService {

    private static final Logger log = LoggerFactory.getLogger(PreferenceService.class);
    private static final String DEFAULT_USER_EMAIL = "candidate@local.jobagent";

    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;

    public PreferenceService(
            UserRepository userRepository,
            UserPreferenceRepository preferenceRepository) {
        this.userRepository = userRepository;
        this.preferenceRepository = preferenceRepository;
    }

    @Transactional(readOnly = true)
    public PreferenceDto getPreferences() {
        UserPreference pref = getDefaultPreferenceEntity();
        return new PreferenceDto(
                pref.getTargetRoles(),
                pref.getSkills(),
                pref.getPreferredLocations(),
                pref.getMinimumExperience(),
                pref.getMaximumExperience(),
                pref.getMinimumMatchScore(),
                pref.getApprovalRequired(),
                pref.getSavedProfileAnswers()
        );
    }

    @Transactional
    public PreferenceDto updatePreferences(PreferenceDto request) {
        if (request.maximumExperience() < request.minimumExperience()) {
            throw new IllegalArgumentException("Maximum experience cannot be less than minimum experience.");
        }

        UserPreference pref = getDefaultPreferenceEntity();
        pref.setTargetRoles(cleanList(request.targetRoles()));
        pref.setSkills(cleanList(request.skills()));
        pref.setPreferredLocations(cleanList(request.preferredLocations()));
        pref.setMinimumExperience(request.minimumExperience());
        pref.setMaximumExperience(request.maximumExperience());
        pref.setMinimumMatchScore(request.minimumMatchScore());
        // Safety guard: keep approval requirement configurable but logged whenever changed
        if (!Boolean.TRUE.equals(request.approvalRequired())) {
            log.warn("User attempted to disable approvalRequired preference; backend submission guard still enforces explicit approval.");
        }
        pref.setApprovalRequired(request.approvalRequired());
        if (request.savedProfileAnswers() != null) {
            pref.setSavedProfileAnswers(cleanAnswersMap(request.savedProfileAnswers()));
        }

        UserPreference saved = preferenceRepository.save(pref);
        log.info("Updated preferences (minScore={}, exp={}–{}, approvalRequired={})",
                saved.getMinimumMatchScore(), saved.getMinimumExperience(),
                saved.getMaximumExperience(), saved.getApprovalRequired());

        return new PreferenceDto(
                saved.getTargetRoles(),
                saved.getSkills(),
                saved.getPreferredLocations(),
                saved.getMinimumExperience(),
                saved.getMaximumExperience(),
                saved.getMinimumMatchScore(),
                saved.getApprovalRequired(),
                saved.getSavedProfileAnswers()
        );
    }

    private Map<String, String> cleanAnswersMap(Map<String, String> raw) {
        Map<String, String> cleaned = new LinkedHashMap<>();
        raw.forEach((key, value) -> {
            if (key != null && !key.isBlank() && value != null && !value.isBlank()) {
                cleaned.put(key.trim(), value.trim());
            }
        });
        return cleaned;
    }

    private UserPreference getDefaultPreferenceEntity() {
        User user = userRepository.findByEmail(DEFAULT_USER_EMAIL)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Default user not found. Verify Flyway migration V3 has been applied."));
        return preferenceRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "User preferences not found. Verify Flyway migration V3 has been applied."));
    }

    private List<String> cleanList(List<String> values) {
        return values.stream()
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .distinct()
                .toList();
    }
}
