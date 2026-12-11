package com.dapcode.backend_core.dto.admin;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateTheoryRequest {
    @Size(max = 255, message = "Slug tối đa 255 ký tự")
    private String slug;

    @NotBlank(message = "Tiêu đề không được để trống")
    @Size(max = 255, message = "Tiêu đề tối đa 255 ký tự")
    private String title;

    @NotBlank(message = "Danh mục không được để trống")
    @Size(max = 100, message = "Danh mục tối đa 100 ký tự")
    private String category;

    private String summary;

    @NotBlank(message = "Nội dung Markdown không được để trống")
    @JsonAlias({"content", "contentMarkdown"})
    private String contentMarkdown;

    @Builder.Default
    private int orderIndex = 0;

    @Builder.Default
    @JsonProperty("isPublished")
    @JsonAlias("published")
    private boolean isPublished = true;
}
