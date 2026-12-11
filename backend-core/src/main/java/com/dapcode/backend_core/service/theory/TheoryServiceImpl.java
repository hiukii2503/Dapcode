package com.dapcode.backend_core.service.theory;

import java.util.List;
import java.util.UUID;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.dapcode.backend_core.common.ErrorCode;
import com.dapcode.backend_core.dto.admin.CreateTheoryRequest;
import com.dapcode.backend_core.dto.admin.UpdateTheoryRequest;
import com.dapcode.backend_core.dto.common.PageResponse;
import com.dapcode.backend_core.dto.theory.TheoryDetailResponse;
import com.dapcode.backend_core.dto.theory.TheorySummaryResponse;
import com.dapcode.backend_core.entity.Theories;
import com.dapcode.backend_core.exception.AppException;
import com.dapcode.backend_core.repository.TheoryRepository;

import lombok.RequiredArgsConstructor;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class TheoryServiceImpl implements TheoryService {

    private final TheoryRepository theoryRepository;

    private static final int MAX_SLUG_BASE_LENGTH = 248;

    private String toSlug(String input) {
        if (input == null) {
            return "";
        }
        String slug = input.trim().toLowerCase()
                .replaceAll("[áàảãạăắằẳẵặâấầẩẫậ]", "a")
                .replaceAll("[éèẻẽẹêếềểễệ]", "e")
                .replaceAll("[íìỉĩị]", "i")
                .replaceAll("[óòỏõọôốồổỗộơớờởỡợ]", "o")
                .replaceAll("[úùủũụưứừửữự]", "u")
                .replaceAll("[ýỳỷỹỵ]", "y")
                .replaceAll("đ", "d")
                .replaceAll("[^a-z0-9\\s-]", "")
                .replaceAll("\\s+", "-")
                .replaceAll("-+", "-")
                .replaceAll("^-+|-+$", "");
        if (slug.length() > MAX_SLUG_BASE_LENGTH) {
            slug = slug.substring(0, MAX_SLUG_BASE_LENGTH).replaceAll("-+$", "");
        }
        return slug;
    }

    @Override
    public List<TheorySummaryResponse> getTheories(String category) {
        String cleanCategory = (category != null && !category.isBlank()) ? category.trim() : null;

        List<Theories> list = theoryRepository.findPublishedTheories(cleanCategory);

        return list.stream()
                .map(t -> TheorySummaryResponse.builder()
                        .id(t.getId())
                        .slug(t.getSlug())
                        .title(t.getTitle())
                        .category(t.getCategory())
                        .summary(t.getSummary())
                        .orderIndex(t.getOrderIndex())
                        .build())
                .toList();
    }

    @Override
    public PageResponse<TheorySummaryResponse> getTheoriesPaged(String category, String search, Pageable pageable) {
        String cleanCategory = (category != null && !category.isBlank()) ? category.trim() : null;
        String cleanSearch = (search != null && !search.isBlank()) ? search.trim() : null;

        Page<Theories> pageResult = theoryRepository.findPublishedTheoriesPaged(cleanCategory, cleanSearch, pageable);

        List<TheorySummaryResponse> content = pageResult.getContent().stream()
                .map(t -> TheorySummaryResponse.builder()
                        .id(t.getId())
                        .slug(t.getSlug())
                        .title(t.getTitle())
                        .category(t.getCategory())
                        .summary(t.getSummary())
                        .orderIndex(t.getOrderIndex())
                        .build())
                .toList();

        return PageResponse.<TheorySummaryResponse>builder()
                .content(content)
                .page(pageResult.getNumber())
                .size(pageResult.getSize())
                .totalElements(pageResult.getTotalElements())
                .totalPages(pageResult.getTotalPages())
                .isFirst(pageResult.isFirst())
                .isLast(pageResult.isLast())
                .build();
    }

    @Override
    public TheoryDetailResponse getTheoryBySlug(String slug) {
        Theories theory = theoryRepository.findBySlugAndIsPublishedTrue(slug)
                .orElseThrow(() -> new AppException(ErrorCode.THEORY_NOT_FOUND));
        return TheoryDetailResponse.builder()
                .id(theory.getId())
                .slug(theory.getSlug())
                .title(theory.getTitle())
                .category(theory.getCategory())
                .summary(theory.getSummary())
                .contentMarkdown(theory.getContentMarkdown())
                .orderIndex(theory.getOrderIndex())
                .build();
    }

    @Override
    public List<String> getCategories() {
        return theoryRepository.findDistinctCategories();
    }

    @Override
    @Transactional
    @CacheEvict(value = "theories", allEntries = true)
    public Theories createTheory(CreateTheoryRequest req) {
        String slug = (req.getSlug() == null || req.getSlug().isBlank())
                ? toSlug(req.getTitle())
                : toSlug(req.getSlug());
        if (slug.isBlank()) {
            slug = "theory-" + UUID.randomUUID().toString().substring(0, 8);
        }

        if (theoryRepository.existsBySlug(slug)) {
            slug = slug + "-" + UUID.randomUUID().toString().substring(0, 6);
        }

        Theories theory = Theories.builder()
                .title(req.getTitle().trim())
                .slug(slug)
                .category(req.getCategory().trim())
                .summary(req.getSummary())
                .contentMarkdown(req.getContentMarkdown())
                .orderIndex(req.getOrderIndex())
                .isPublished(req.isPublished())
                .build();
        return theoryRepository.save(theory);
    }

    @Override
    @Transactional
    @CacheEvict(value = "theories", allEntries = true)
    public Theories updateTheory(UUID id, UpdateTheoryRequest req) {
        Theories theory = theoryRepository.findById(id).orElseThrow(() -> new AppException(ErrorCode.THEORY_NOT_FOUND));

        theory.setTitle(req.getTitle().trim());
        if (req.getCategory() != null && !req.getCategory().isBlank()) {
            theory.setCategory(req.getCategory().trim());
        }
        theory.setSummary(req.getSummary());
        theory.setContentMarkdown(req.getContentMarkdown());
        if (req.getOrderIndex() != null) {
            theory.setOrderIndex(req.getOrderIndex());
        }
        if (req.getIsPublished() != null) {
            theory.setPublished(req.getIsPublished());
        }
        return theoryRepository.save(theory);
    }

    @Override
    @Transactional
    @CacheEvict(value = "theories", allEntries = true)
    public void deleteTheory(UUID id) {
        Theories theory = theoryRepository.findById(id)
                .orElseThrow(() -> new AppException(ErrorCode.THEORY_NOT_FOUND));
        theoryRepository.delete(theory);
    }

    @Override
    public List<Theories> getAdminTheories(String category) {
        String cleanCategory = (category != null && !category.isBlank()) ? category.trim() : null;

        return theoryRepository.findAllTheoriesForAdmin(cleanCategory);
    }

    @Override
    public Theories getAdminTheoryById(UUID id) {
        return theoryRepository.findById(id)
                .orElseThrow(() -> new AppException(ErrorCode.THEORY_NOT_FOUND));
    }

}
