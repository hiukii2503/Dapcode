package com.dapcode.backend_core.dto.admin;

import java.time.Instant;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminProblemSubmissionResponse {
    private UUID submissionId;
    private UUID userId;
    private String username;
    private String email;
    private String avatarUrl;
    private String status;
    private int languageId;
    private Double totalRuntimeMs;
    private Integer maxMemoryKb;
    private String sourceCode;
    private Instant createdAt;
}
