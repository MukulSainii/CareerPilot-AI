package com.jobagent.config;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class AiConfig {

    private final boolean aiEnabled;
    private final String apiKey;
    private final int maxInputChars;

    public AiConfig(
            @Value("${app.ai.enabled:true}") boolean aiEnabled,
            @Value("${spring.ai.openai.api-key:not-configured}") String apiKey,
            @Value("${app.ai.max-input-chars:12000}") int maxInputChars) {
        this.aiEnabled = aiEnabled;
        this.apiKey = apiKey;
        this.maxInputChars = maxInputChars;
    }

    @Bean
    public ChatClient jobAgentChatClient(ChatClient.Builder chatClientBuilder) {
        return chatClientBuilder.build();
    }

    public boolean isLiveAiConfigured() {
        if (!aiEnabled || apiKey == null) {
            return false;
        }
        String trimmed = apiKey.trim();
        return !trimmed.isEmpty()
                && !trimmed.equalsIgnoreCase("not-configured")
                && !trimmed.equalsIgnoreCase("test-disabled")
                && !trimmed.equalsIgnoreCase("your_api_key");
    }

    public int getMaxInputChars() {
        return maxInputChars;
    }
}
