package com.dapcode.backend_core.service.submission;

import java.util.UUID;
import java.util.List;

import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import com.dapcode.backend_core.dto.submission.SubmissionDetailResponse;
import com.dapcode.backend_core.dto.submission.SubmissionResponse;
import com.dapcode.backend_core.dto.submission.SubmitCodeRequest;
import com.dapcode.backend_core.entity.Users;

public interface SubmissionService {

    SubmissionResponse submitAndEvaluate(SubmitCodeRequest request);

    SubmissionResponse runCode(SubmitCodeRequest request);

    SubmissionDetailResponse getSubmissionById(UUID id, Users currUser);

    SseEmitter subscribeStream(UUID submissionId, Users currUser);

    List<String> getSolvedProblemSlugs(UUID userId);

    List<SubmissionDetailResponse> getSubmissionHistory(UUID userId, String problemSlug);
}
