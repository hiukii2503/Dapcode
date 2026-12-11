package com.dapcode.backend_core.service.submission;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import com.dapcode.backend_core.dto.submission.SubmissionProgressEvent;

import lombok.extern.slf4j.Slf4j;

@Component
@Slf4j
public class SubmissionStreamManager {
    private static final long STREAM_TIMEOUT = 60_000L;

    private final Map<UUID, List<SseEmitter>> emitterMap = new ConcurrentHashMap<>();

    private void removeEmitter(UUID submissionId, SseEmitter emitter) {
        emitterMap.computeIfPresent(submissionId, (id, emitters) -> {
            emitters.remove(emitter);
            return emitters.isEmpty() ? null : emitters;
        });
    }

    public SseEmitter createEmitter(UUID submissionId) {
        SseEmitter emitter = new SseEmitter(STREAM_TIMEOUT);

        emitterMap.compute(submissionId, (id, emitters) -> {
            List<SseEmitter> list = (emitters != null) ? emitters : new CopyOnWriteArrayList<>();
            list.add(emitter);
            return list;
        });

        emitter.onCompletion(() -> removeEmitter(submissionId, emitter));
        emitter.onTimeout(() -> removeEmitter(submissionId, emitter));
        emitter.onError(e -> removeEmitter(submissionId, emitter));

        try {
            emitter.send(SseEmitter.event().name("INIT").data("Connected to Submission Stream"));
        } catch (Exception e) {
            log.warn("Không thể gửi event INIT cho submissionId: {}", submissionId);
            removeEmitter(submissionId, emitter);
            try {
                emitter.completeWithError(e);
            } catch (Exception ignored) {
            }
        }

        return emitter;
    }

    public void sendProgress(UUID submissionId, SubmissionProgressEvent event) {
        if (submissionId == null) {
            return;
        }
        List<SseEmitter> emitters = emitterMap.get(submissionId);
        if (emitters == null || emitters.isEmpty()) {
            return;
        }

        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name("TEST_PROGRESS").data(event));
            } catch (Exception e) {
                log.warn("Lỗi khi gửi TEST_PROGRESS cho submissionId: {}", submissionId);
                removeEmitter(submissionId, emitter);
                try {
                    emitter.completeWithError(e);
                } catch (Exception ignored) {
                }
            }
        }
    }

    public void sendCompleted(UUID submissionId, Object response) {
        if (submissionId == null) {
            return;
        }
        List<SseEmitter> emitters = emitterMap.remove(submissionId);
        if (emitters == null || emitters.isEmpty()) {
            return;
        }

        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name("SUBMISSION_COMPLETE").data(response));
                emitter.complete();
            } catch (Exception e) {
                log.warn("Lỗi khi gửi SUBMISSION_COMPLETE cho submissionId: {}", submissionId);
                try {
                    emitter.completeWithError(e);
                } catch (Exception ignored) {
                }
            }
        }
    }

    public void sendError(UUID submissionId, String errorMessage) {
        if (submissionId == null) {
            return;
        }
        List<SseEmitter> emitters = emitterMap.remove(submissionId);
        if (emitters == null || emitters.isEmpty()) {
            return;
        }
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name("ERROR").data(errorMessage));
                emitter.complete();
            } catch (Exception e) {
                try {
                    emitter.completeWithError(e);
                } catch (Exception ignored) {
                }
            }
        }
    }
}
