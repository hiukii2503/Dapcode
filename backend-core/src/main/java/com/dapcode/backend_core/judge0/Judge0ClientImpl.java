package com.dapcode.backend_core.judge0;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Component
@RequiredArgsConstructor
public class Judge0ClientImpl implements Judge0Client {

    private static final int MAX_BATCH_CHUNK = 20;

    private final RestClient judge0RestClient;

    @Override
    public Judge0Response executeSingle(Judge0SubmissionRequest request) {
        log.info("Sending submission to Judge0: languageId={}", request.getLanguage_id());

        return judge0RestClient.post()
                .uri("/submissions?wait=true&base64_encoded=false")
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(Judge0Response.class);
    }

    @Override
    public List<Judge0Response> executeBatch(List<Judge0SubmissionRequest> requests) {
        if (requests == null || requests.isEmpty()) {
            return Collections.emptyList();
        }
        if (requests.size() <= MAX_BATCH_CHUNK) {
            return executeBatchChunk(requests);
        }

        List<Judge0Response> combined = new ArrayList<>(requests.size());
        for (int start = 0; start < requests.size(); start += MAX_BATCH_CHUNK) {
            int end = Math.min(start + MAX_BATCH_CHUNK, requests.size());
            combined.addAll(executeBatchChunk(requests.subList(start, end)));
        }
        return combined;
    }

    private List<Judge0Response> executeBatchChunk(List<Judge0SubmissionRequest> requests) {
        log.info("Sending batch submissions to Judge0: count={}", requests.size());

        Map<String, List<Judge0SubmissionRequest>> payload = Map.of("submissions", requests);

        List<Map<String, String>> tokenResponses = judge0RestClient.post()
                .uri("/submissions/batch?base64_encoded=false")
                .contentType(MediaType.APPLICATION_JSON)
                .body(payload)
                .retrieve()
                .body(new ParameterizedTypeReference<List<Map<String, String>>>() {
                });

        if (tokenResponses == null || tokenResponses.isEmpty()) {
            return Collections.emptyList();
        }

        List<String> validTokens = tokenResponses.stream()
                .filter(Objects::nonNull)
                .map(res -> res.get("token"))
                .filter(t -> t != null && !t.isBlank())
                .toList();
        if (validTokens.isEmpty()) {
            return Collections.emptyList();
        }

        String tokens = validTokens.stream().collect(Collectors.joining(","));
        String getUri = "/submissions/batch?tokens=" + tokens + "&base64_encoded=true";

        for (int attempt = 0; attempt < 100; attempt++) {
            try {
                Thread.sleep(300);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                break;
            }

            try {
                BatchResponse batchResult = judge0RestClient.get()
                        .uri(getUri)
                        .retrieve()
                        .body(BatchResponse.class);

                if (batchResult != null && batchResult.submissions() != null && !batchResult.submissions().isEmpty()) {
                    boolean allFinished = batchResult.submissions().stream()
                            .allMatch(sub -> sub != null && sub.getStatus() != null
                                    && sub.getStatus().getId() != Judge0Status.IN_QUEUE.getId()
                                    && sub.getStatus().getId() != Judge0Status.PROCESSING.getId());

                    if (allFinished) {
                        return batchResult.submissions();
                    }
                }
            } catch (Exception e) {
                log.warn("Error polling Judge0 batch attempt {}: {}", attempt, e.getMessage());
            }
        }

        try {
            BatchResponse finalResult = judge0RestClient.get()
                    .uri(getUri)
                    .retrieve()
                    .body(BatchResponse.class);

            return (finalResult != null && finalResult.submissions() != null)
                    ? finalResult.submissions()
                    : Collections.emptyList();
        } catch (Exception e) {
            log.error("Failed to retrieve final Judge0 batch result: {}", e.getMessage());
            return Collections.emptyList();
        }
    }

    private record BatchResponse(List<Judge0Response> submissions) {
    }
}
