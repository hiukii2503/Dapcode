package com.dapcode.backend_core.repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.dapcode.backend_core.entity.TestCase;

public interface TestCaseRepository extends JpaRepository<TestCase, UUID> {
    @Query("SELECT t FROM TestCase t WHERE t.problem.id = :problemId ORDER BY t.createdAt ASC, t.id ASC")
    List<TestCase> findByProblemId(@Param("problemId") UUID problemId);

    @Query("SELECT t FROM TestCase t WHERE t.problem.id = :problemId AND t.isHidden = false ORDER BY t.createdAt ASC, t.id ASC")
    List<TestCase> findByProblemIdAndIsHiddenFalse(@Param("problemId") UUID problemId);
}
