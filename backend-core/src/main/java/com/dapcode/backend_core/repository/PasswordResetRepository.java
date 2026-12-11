package com.dapcode.backend_core.repository;

import java.util.UUID;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.dapcode.backend_core.entity.PasswordResetOtp;

public interface PasswordResetRepository extends JpaRepository<PasswordResetOtp, UUID> {
    Optional<PasswordResetOtp> findTopByUserIdOrderByCreatedAtDesc(UUID userId);

    Optional<PasswordResetOtp> findTopByUserIdAndUsedFalseOrderByCreatedAtDesc(UUID userId);

    @Modifying
    @Query("UPDATE PasswordResetOtp o SET o.used = true WHERE o.user.id = :userId AND o.used = false")
    void invalidateAllActiveByUserId(@Param("userId") UUID userId);
}
