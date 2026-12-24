package com.jobagent.ai;

import java.util.List;

/**
 * Validated structured output returned by the AI job analysis prompt.
 */
public record AiJobExtraction(
        List<String> mandatorySkills,
        List<String> optionalSkills,
        List<String> responsibilities,
        Integer requiredMinExperience,
        Integer requiredMaxExperience,
        String jobRoleSummary,
        String locationRequirement,
        List<String> matchingSkills,
        List<String> missingSkills,
        List<String> otherRequirements,
        String explanation
) {
}
