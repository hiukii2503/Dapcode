package com.dapcode.backend_core.dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import javax.sql.DataSource;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.datasource.DataSourceUtils;
import org.springframework.stereotype.Repository;

import com.dapcode.backend_core.entity.Problem;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Repository
public class ProblemDAOImpl implements ProblemDAO {

    private final DataSource dataSource;

    public ProblemDAOImpl() {
        this.dataSource = null;
    }

    @Autowired
    public ProblemDAOImpl(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @FunctionalInterface
    private interface SqlCallback<T> {
        T execute(Connection conn) throws SQLException;
    }

    private <T> T withConnection(SqlCallback<T> callback, String opName) {
        Connection conn = null;
        try {
            conn = (dataSource != null) ? DataSourceUtils.getConnection(dataSource) : DBContext.getConnection();
            return callback.execute(conn);
        } catch (SQLException e) {
            log.error("SQL error in {}: {}", opName, e.getMessage());
            throw new DataAccessResourceFailureException("Database error in " + opName, e);
        } finally {
            if (conn != null) {
                if (dataSource != null) {
                    DataSourceUtils.releaseConnection(conn, dataSource);
                } else {
                    try {
                        conn.close();
                    } catch (SQLException ignored) {
                    }
                }
            }
        }
    }

    private Problem mapResultSetToProblem(ResultSet rs) throws SQLException {
        return Problem.builder()
                .id((UUID) rs.getObject("id"))
                .slug(rs.getString("slug"))
                .title(rs.getString("title"))
                .difficulty(rs.getString("difficulty"))
                .category(rs.getString("category"))
                .descriptionMarkdown(rs.getString("description_markdown"))
                .timeLimitMs(rs.getInt("time_limit_ms"))
                .memoryLimitKb(rs.getInt("memory_limit_kb"))
                .starterCode(rs.getString("starter_code"))
                .isPublished(rs.getBoolean("is_published"))
                .createdAt(rs.getTimestamp("created_at") != null ? rs.getTimestamp("created_at").toInstant() : null)
                .updatedAt(rs.getTimestamp("updated_at") != null ? rs.getTimestamp("updated_at").toInstant() : null)
                .build();
    }

    private Problem mapSummaryRow(ResultSet rs) throws SQLException {
        return Problem.builder()
                .id((UUID) rs.getObject("id"))
                .slug(rs.getString("slug"))
                .title(rs.getString("title"))
                .difficulty(rs.getString("difficulty"))
                .category(rs.getString("category"))
                .isPublished(rs.getBoolean("is_published"))
                .createdAt(rs.getTimestamp("created_at") != null ? rs.getTimestamp("created_at").toInstant() : null)
                .updatedAt(rs.getTimestamp("updated_at") != null ? rs.getTimestamp("updated_at").toInstant() : null)
                .build();
    }

    @Override
    public List<Problem> findAll() {
        String sql = "SELECT * FROM problems ORDER BY created_at DESC";
        return withConnection(conn -> {
            List<Problem> list = new ArrayList<>();
            try (PreparedStatement ps = conn.prepareStatement(sql);
                 ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    list.add(mapResultSetToProblem(rs));
                }
            }
            return list;
        }, "findAll");
    }

    @Override
    public Optional<Problem> findById(UUID id) {
        String sql = "SELECT * FROM problems WHERE id = ?";
        return withConnection(conn -> {
            try (PreparedStatement ps = conn.prepareStatement(sql)) {
                ps.setObject(1, id);
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) {
                        return Optional.of(mapResultSetToProblem(rs));
                    }
                }
            }
            return Optional.empty();
        }, "findById");
    }

    @Override
    public Optional<Problem> findBySlug(String slug) {
        String sql = "SELECT * FROM problems WHERE slug = ?";
        return withConnection(conn -> {
            try (PreparedStatement ps = conn.prepareStatement(sql)) {
                ps.setString(1, slug);
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) {
                        return Optional.of(mapResultSetToProblem(rs));
                    }
                }
            }
            return Optional.empty();
        }, "findBySlug");
    }

    @Override
    public boolean existsBySlug(String slug) {
        String sql = "SELECT 1 FROM problems WHERE slug = ? LIMIT 1";
        return withConnection(conn -> {
            try (PreparedStatement ps = conn.prepareStatement(sql)) {
                ps.setString(1, slug);
                try (ResultSet rs = ps.executeQuery()) {
                    return rs.next();
                }
            }
        }, "existsBySlug");
    }

    private void validateProblem(Problem problem) {
        if (problem == null) {
            throw new IllegalArgumentException("Dữ liệu bài tập không được rỗng!");
        }
        if (problem.getTitle() == null || problem.getTitle().trim().isEmpty()) {
            throw new IllegalArgumentException("Tiêu đề bài tập không được để trống!");
        }
        if (problem.getTitle().length() > 200) {
            throw new IllegalArgumentException("Tiêu đề tối đa 200 ký tự!");
        }
        if (problem.getDifficulty() == null || problem.getDifficulty().trim().isEmpty()) {
            throw new IllegalArgumentException("Độ khó không được để trống!");
        }
        if (problem.getDescriptionMarkdown() == null || problem.getDescriptionMarkdown().trim().isEmpty()) {
            throw new IllegalArgumentException("Mô tả đề bài không được để trống!");
        }
        if (problem.getTimeLimitMs() <= 0) {
            problem.setTimeLimitMs(2000);
        }
        if (problem.getMemoryLimitKb() <= 0) {
            problem.setMemoryLimitKb(262144);
        }
    }

    @Override
    public Problem insert(Problem problem) {
        validateProblem(problem);
        String sql = """
                INSERT INTO problems (id, slug, title, difficulty, category, description_markdown, time_limit_ms, memory_limit_kb, starter_code, is_published, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """;
        UUID newId = problem.getId() != null ? problem.getId() : UUID.randomUUID();
        problem.setId(newId);
        Timestamp now = new Timestamp(System.currentTimeMillis());

        return withConnection(conn -> {
            try (PreparedStatement ps = conn.prepareStatement(sql)) {
                ps.setObject(1, newId);
                ps.setString(2, problem.getSlug());
                ps.setString(3, problem.getTitle());
                ps.setString(4, problem.getDifficulty());
                ps.setString(5, problem.getCategory());
                ps.setString(6, problem.getDescriptionMarkdown());
                ps.setInt(7, problem.getTimeLimitMs());
                ps.setInt(8, problem.getMemoryLimitKb());
                ps.setString(9, problem.getStarterCode());
                ps.setBoolean(10, problem.isPublished());
                ps.setTimestamp(11, now);
                ps.setTimestamp(12, now);

                if (ps.executeUpdate() > 0) {
                    problem.setCreatedAt(now.toInstant());
                    problem.setUpdatedAt(now.toInstant());
                    return problem;
                }
            }
            return null;
        }, "insert");
    }

    @Override
    public Problem update(Problem problem) {
        validateProblem(problem);
        String sql = """
                UPDATE problems
                SET title = ?, difficulty = ?, category = ?, description_markdown = ?, time_limit_ms = ?, memory_limit_kb = ?, starter_code = ?, is_published = ?, updated_at = ?
                WHERE id = ?
                """;
        Timestamp now = new Timestamp(System.currentTimeMillis());
        return withConnection(conn -> {
            try (PreparedStatement ps = conn.prepareStatement(sql)) {
                ps.setString(1, problem.getTitle());
                ps.setString(2, problem.getDifficulty());
                ps.setString(3, problem.getCategory());
                ps.setString(4, problem.getDescriptionMarkdown());
                ps.setInt(5, problem.getTimeLimitMs());
                ps.setInt(6, problem.getMemoryLimitKb());
                ps.setString(7, problem.getStarterCode());
                ps.setBoolean(8, problem.isPublished());
                ps.setTimestamp(9, now);
                ps.setObject(10, problem.getId());

                if (ps.executeUpdate() > 0) {
                    problem.setUpdatedAt(now.toInstant());
                    return problem;
                }
            }
            return null;
        }, "update");
    }

    @Override
    public boolean delete(UUID id) {
        String sql = "DELETE FROM problems WHERE id = ?";
        return withConnection(conn -> {
            try (PreparedStatement ps = conn.prepareStatement(sql)) {
                ps.setObject(1, id);
                return ps.executeUpdate() > 0;
            }
        }, "delete");
    }

    @Override
    public List<Problem> findWithFilters(String category, String difficulty, String search, int page, int size) {
        return findWithFilters(category, difficulty, search, null, page, size);
    }

    @Override
    public List<Problem> findWithFilters(String category, String difficulty, String search, Boolean isPublished,
            int page, int size) {
        StringBuilder sql = new StringBuilder(
                "SELECT id, slug, title, difficulty, category, is_published, created_at, updated_at FROM problems WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        appendFilterClauses(sql, params, category, difficulty, search, isPublished);

        int pageSize = Math.min(Math.max(size > 0 ? size : 20, 1), 1000);
        int pageIndex = Math.max(page, 0);
        long offset = (long) pageIndex * pageSize;

        sql.append("ORDER BY created_at DESC LIMIT ? OFFSET ?");
        params.add(pageSize);
        params.add(offset);

        return withConnection(conn -> {
            List<Problem> list = new ArrayList<>();
            try (PreparedStatement ps = conn.prepareStatement(sql.toString())) {
                for (int i = 0; i < params.size(); i++) {
                    ps.setObject(i + 1, params.get(i));
                }
                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) {
                        list.add(mapSummaryRow(rs));
                    }
                }
            }
            return list;
        }, "findWithFilters");
    }

    @Override
    public long countWithFilters(String category, String difficulty, String search) {
        return countWithFilters(category, difficulty, search, null);
    }

    @Override
    public long countWithFilters(String category, String difficulty, String search, Boolean isPublished) {
        StringBuilder sql = new StringBuilder("SELECT COUNT(*) FROM problems WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        appendFilterClauses(sql, params, category, difficulty, search, isPublished);

        return withConnection(conn -> {
            try (PreparedStatement ps = conn.prepareStatement(sql.toString())) {
                for (int i = 0; i < params.size(); i++) {
                    ps.setObject(i + 1, params.get(i));
                }
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) {
                        return rs.getLong(1);
                    }
                }
            }
            return 0L;
        }, "countWithFilters");
    }

    private void appendFilterClauses(StringBuilder sql, List<Object> params,
            String category, String difficulty, String search, Boolean isPublished) {
        if (isPublished != null) {
            sql.append("AND is_published = ? ");
            params.add(isPublished);
        }
        if (category != null && !category.isBlank()) {
            sql.append("AND LOWER(category) = LOWER(?) ");
            params.add(category.trim());
        }
        if (difficulty != null && !difficulty.isBlank()) {
            sql.append("AND LOWER(difficulty) = LOWER(?) ");
            params.add(difficulty.trim());
        }
        if (search != null && !search.isBlank()) {
            sql.append("AND (LOWER(title) LIKE LOWER(?) OR LOWER(slug) LIKE LOWER(?)) ");
            String keyword = "%" + search.trim() + "%";
            params.add(keyword);
            params.add(keyword);
        }
    }
}
