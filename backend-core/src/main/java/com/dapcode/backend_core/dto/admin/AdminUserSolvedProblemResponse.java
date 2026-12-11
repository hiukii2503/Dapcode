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
public class AdminUserSolvedProblemResponse {
    private UUID problemId;
    private String slug;
    private String title;
    private String difficulty;
    private String category;
    private long totalAttempts;
    private long acceptedAttempts;
    private Double bestRuntimeMs;
    private Integer bestMemoryKb;
    private Instant lastSolvedAt;
}
