package com.dapcode.backend_core.dto.admin;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateProblemRequest {

    @NotBlank(message = "Tiêu đề không được để trống")
    @Size(max = 200, message = "Tiêu đề tối đa 200 ký tự")
    private String title;

    @NotBlank(message = "Độ khó không được để trống")
    @Size(max = 20, message = "Độ khó tối đa 20 ký tự")
    private String difficulty;

    @Size(max = 100, message = "Danh mục tối đa 100 ký tự")
    private String category;

    @NotBlank(message = "Mô tả đề bài không được để trống")
    private String descriptionMarkdown;

    @Min(value = 100, message = "Giới hạn thời gian tối thiểu 100ms")
    @Max(value = 15000, message = "Giới hạn thời gian tối đa 15000ms")
    private Integer timeLimitMs;

    @Min(value = 16384, message = "Giới hạn bộ nhớ tối thiểu 16MB")
    @Max(value = 2621440, message = "Giới hạn bộ nhớ tối đa 2560MB")
    private Integer memoryLimitKb;

    private String starterCode;

    @JsonProperty("isPublished")
    @JsonAlias("published")
    private Boolean isPublished;
}
