package com.dapcode.backend_core.controller;

import java.util.UUID;
import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import com.dapcode.backend_core.common.ApiResponse;
import com.dapcode.backend_core.common.ErrorCode;
import com.dapcode.backend_core.dto.submission.SubmissionDetailResponse;
import com.dapcode.backend_core.dto.submission.SubmissionResponse;
import com.dapcode.backend_core.dto.submission.SubmitCodeRequest;
import com.dapcode.backend_core.entity.Users;
import com.dapcode.backend_core.exception.AppException;
import com.dapcode.backend_core.service.submission.SubmissionService;
import org.springframework.http.MediaType;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@RestController
@RequestMapping("/api/v1/submissions")
@RequiredArgsConstructor
public class SubmissionController {

    private final SubmissionService submissionService;

    @PostMapping
    public ApiResponse<SubmissionResponse> submitCode(@AuthenticationPrincipal Users currUser,
            @Valid @RequestBody SubmitCodeRequest req) {
        if (currUser == null) {
            throw new AppException(ErrorCode.UNAUTHENTICATED);
        }
        req.setUserId(currUser.getId());
        return ApiResponse.success(submissionService.submitAndEvaluate(req));
    }

    @PostMapping("/run")
    public ApiResponse<SubmissionResponse> runCode(@AuthenticationPrincipal Users currUser,
            @Valid @RequestBody SubmitCodeRequest req) {
        if (currUser == null) {
            throw new AppException(ErrorCode.UNAUTHENTICATED);
        }
        req.setUserId(currUser.getId());
        return ApiResponse.success(submissionService.runCode(req));
    }

    @GetMapping("/{id}")
    public ApiResponse<SubmissionDetailResponse> getSubmissionById(@PathVariable UUID id,
            @AuthenticationPrincipal Users currUser) {
        SubmissionDetailResponse res = submissionService.getSubmissionById(id, currUser);
        return ApiResponse.success(res);
    }

    @GetMapping(value = "/{id}/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamSubmissionProgress(@PathVariable UUID id, @AuthenticationPrincipal Users currUser) {
        return submissionService.subscribeStream(id, currUser);

    }

    @GetMapping("/solved-slugs")
    public ApiResponse<List<String>> getSolvedSlugs(@AuthenticationPrincipal Users currUser) {
        if (currUser == null) {
            return ApiResponse.success(List.of());
        }
        return ApiResponse.success(submissionService.getSolvedProblemSlugs(currUser.getId()));
    }

    @GetMapping("/history")
    public ApiResponse<List<SubmissionDetailResponse>> getSubmissionHistory(
            @AuthenticationPrincipal Users currUser,
            @RequestParam(required = false) String problemSlug) {
        if (currUser == null) {
            return ApiResponse.success(List.of());
        }
        return ApiResponse.success(
                submissionService.getSubmissionHistory(currUser.getId(), problemSlug));
    }

}
