package com.dapcode.backend_core.dto.admin;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Getter
@Setter
public class CreateProblemRequest {
    @Size(max = 100, message = "Slug tối đa 100 ký tự")
    private String slug;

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

    @Builder.Default
    @Min(value = 100, message = "Giới hạn thời gian tối thiểu 100ms")
    @Max(value = 15000, message = "Giới hạn thời gian tối đa 15000ms")
    private int timeLimitMs = 2000;

    @Builder.Default
    @Min(value = 16384, message = "Giới hạn bộ nhớ tối thiểu 16MB")
    @Max(value = 2621440, message = "Giới hạn bộ nhớ tối đa 2560MB")
    private int memoryLimitKb = 262144;

    private String starterCode;

    @Builder.Default
    @JsonProperty("isPublished")
    @JsonAlias("published")
    private boolean isPublished = true;
}
