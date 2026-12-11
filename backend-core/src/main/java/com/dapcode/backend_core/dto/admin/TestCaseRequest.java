package com.dapcode.backend_core.dto.admin;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TestCaseRequest {
    @NotBlank(message = "Dữ liệu đầu vào (input) không được để trống")
    private String inputData;

    @NotNull(message = "Kết quả kỳ vọng (output) không được null")
    private String expectedOutput;

    @Builder.Default
    @JsonProperty("isHidden")
    @JsonAlias("hidden")
    private boolean isHidden = false;
}
