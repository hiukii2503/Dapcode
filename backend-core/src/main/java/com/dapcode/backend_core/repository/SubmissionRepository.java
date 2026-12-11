package com.dapcode.backend_core.repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.dapcode.backend_core.dto.admin.AdminUserSolvedProblemResponse;
import com.dapcode.backend_core.dto.admin.DailySubmissionProjection;
import com.dapcode.backend_core.entity.Submission;

public interface SubmissionRepository extends JpaRepository<Submission, UUID> {
    @EntityGraph(attributePaths = { "user", "problem" })
    List<Submission> findByUserIdOrderByCreatedAtDesc(UUID userId);

    @EntityGraph(attributePaths = { "user", "problem" })
    List<Submission> findByUserIdAndProblemIdOrderByCreatedAtDesc(UUID userId, UUID problemId);

    @EntityGraph(attributePaths = { "problem" })
    List<Submission> findTop50ByUserIdOrderByCreatedAtDesc(UUID userId);

    @EntityGraph(attributePaths = { "problem" })
    List<Submission> findTop50ByUserIdAndProblemIdOrderByCreatedAtDesc(UUID userId, UUID problemId);

    long countByStatus(String status);

    @EntityGraph(attributePaths = { "user", "problem" })
    List<Submission> findTop5ByOrderByCreatedAtDesc();

    @Query(value = """
            SELECT TO_CHAR(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS dateStr, COUNT(*) AS count
            FROM submissions
            WHERE created_at >= :startDate
            GROUP BY TO_CHAR(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD')
            """, nativeQuery = true)
    List<DailySubmissionProjection> countSubmissionsGroupedByDate(@Param("startDate") Instant startDate);

    @Query("""
            SELECT new com.dapcode.backend_core.dto.admin.AdminUserSolvedProblemResponse(
                p.id,
                p.slug,
                p.title,
                p.difficulty,
                p.category,
                COUNT(s),
                SUM(CASE WHEN UPPER(s.status) = 'ACCEPTED' THEN 1L ELSE 0L END),
                MIN(CASE WHEN UPPER(s.status) = 'ACCEPTED' THEN s.totalRuntimeMs ELSE NULL END),
                MIN(CASE WHEN UPPER(s.status) = 'ACCEPTED' THEN s.maxMemoryKb ELSE NULL END),
                MAX(CASE WHEN UPPER(s.status) = 'ACCEPTED' THEN s.createdAt ELSE NULL END)
            )
            FROM Submission s
            JOIN s.problem p
            WHERE s.user.id = :userId
            GROUP BY p.id, p.slug, p.title, p.difficulty, p.category
            HAVING SUM(CASE WHEN UPPER(s.status) = 'ACCEPTED' THEN 1L ELSE 0L END) > 0
            ORDER BY MAX(CASE WHEN UPPER(s.status) = 'ACCEPTED' THEN s.createdAt ELSE NULL END) DESC
            """)
    List<AdminUserSolvedProblemResponse> findSolvedProblemsSummaryByUserId(@Param("userId") UUID userId);

    @Query("SELECT DISTINCT s.problem.slug FROM Submission s WHERE s.user.id = :userId AND s.status = 'ACCEPTED'")
    List<String> findSolvedProblemSlugsByUserId(@Param("userId") UUID userId);

    boolean existsByUserIdAndProblemIdAndStatus(UUID userId, UUID problemId, String status);

    Optional<Submission> findFirstByUserIdAndStatusOrderByCreatedAtDesc(UUID userId, String status);

    @EntityGraph(attributePaths = { "user", "problem" })
    @Query(value = """
            SELECT s FROM Submission s
            WHERE s.problem.id = :problemId
              AND (cast(:status as String) IS NULL
                   OR UPPER(s.status) = UPPER(cast(:status as String))
                   OR (UPPER(cast(:status as String)) = 'RUNTIME_ERROR' AND UPPER(s.status) LIKE 'RUNTIME_ERROR%'))
            """, countQuery = """
            SELECT COUNT(s) FROM Submission s
            WHERE s.problem.id = :problemId
              AND (cast(:status as String) IS NULL
                   OR UPPER(s.status) = UPPER(cast(:status as String))
                   OR (UPPER(cast(:status as String)) = 'RUNTIME_ERROR' AND UPPER(s.status) LIKE 'RUNTIME_ERROR%'))
            """)
    Page<Submission> findByProblemIdAndStatusPaged(
            @Param("problemId") UUID problemId,
            @Param("status") String status,
            Pageable pageable);
}
