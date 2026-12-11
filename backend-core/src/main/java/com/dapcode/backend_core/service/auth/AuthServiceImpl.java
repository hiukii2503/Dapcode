package com.dapcode.backend_core.service.auth;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collections;
import java.util.Set;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.dapcode.backend_core.common.ErrorCode;
import com.dapcode.backend_core.config.JwtTokenProvider;
import com.dapcode.backend_core.dto.auth.AdminLoginRequest;
import com.dapcode.backend_core.dto.auth.AuthResponse;
import com.dapcode.backend_core.dto.auth.ForgotPasswordRequest;
import com.dapcode.backend_core.dto.auth.LoginGoogleRequest;
import com.dapcode.backend_core.dto.auth.LoginRequest;
import com.dapcode.backend_core.dto.auth.RegisterRequest;
import com.dapcode.backend_core.dto.auth.ResetPasswordRequest;
import com.dapcode.backend_core.dto.auth.UserSummaryDto;
import com.dapcode.backend_core.repository.PasswordResetRepository;
import com.dapcode.backend_core.entity.PasswordResetOtp;
import com.dapcode.backend_core.entity.Users;
import com.dapcode.backend_core.exception.AppException;
import com.dapcode.backend_core.repository.UserRepository;
import com.dapcode.backend_core.service.mail.EmailService;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthServiceImpl implements AuthService {
    private final UserRepository userRepository;
    private final JwtTokenProvider jwtTokenProvider;
    private final PasswordEncoder passwordEncoder;

    private final PasswordResetRepository passwordResetRepository;
    private final EmailService emailService;

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final int OTP_EXPIRY_MINUTES = 5;
    private static final int OTP_RESEND_COOLDOWN_SECONDS = 60;
    private static final int MAX_OTP_FAILED_ATTEMPTS = 5;
    private static final Set<String> RESERVED_USERNAMES = Set.of("admin", "dapcode_admin", "administrator", "root");

    @Value("${spring.security.oauth2.client.registration.google.client-id}")
    private String googleClientId;

    private volatile GoogleIdTokenVerifier googleIdTokenVerifier;

    private GoogleIdTokenVerifier getGoogleIdTokenVerifier() {
        GoogleIdTokenVerifier verifier = googleIdTokenVerifier;
        if (verifier == null) {
            synchronized (this) {
                verifier = googleIdTokenVerifier;
                if (verifier == null) {
                    verifier = new GoogleIdTokenVerifier.Builder(new NetHttpTransport(),
                            GsonFactory.getDefaultInstance())
                            .setAudience(Collections.singletonList(googleClientId))
                            .build();
                    googleIdTokenVerifier = verifier;
                }
            }
        }
        return verifier;
    }

    private GoogleIdToken verifyGoogleIdToken(String idTokenString) {
        try {
            return getGoogleIdTokenVerifier().verify(idTokenString);
        } catch (Exception e) {
            log.error("Lỗi khi verify Google ID Token: {}", e.getMessage());
            return null;
        }
    }

    @Override
    @Transactional
    public AuthResponse authenticateWithGoogle(LoginGoogleRequest req) {
        GoogleIdToken token = verifyGoogleIdToken(req.getIdToken());
        if (token == null) {
            throw new AppException(ErrorCode.UNAUTHENTICATED);
        }

        GoogleIdToken.Payload payload = token.getPayload();
        String googleId = payload.getSubject();
        String rawEmail = payload.getEmail();
        Boolean emailVerified = payload.getEmailVerified();
        if (googleId == null || googleId.isBlank() || rawEmail == null || rawEmail.isBlank()
                || !Boolean.TRUE.equals(emailVerified)) {
            throw new AppException(ErrorCode.UNAUTHENTICATED);
        }

        String email = rawEmail.trim().toLowerCase();
        String name = (String) payload.get("name");
        String pictureUrl = (String) payload.get("picture");

        Users user = userRepository.findByGoogleId(googleId)
                .or(() -> userRepository.findByEmail(email))
                .orElse(null);

        if (user == null) {
            String username = resolveGoogleUsername(name, email);
            user = Users.builder()
                    .username(username)
                    .email(email)
                    .googleId(googleId)
                    .avatarUrl(pictureUrl)
                    .role("ROLE_USER")
                    .isActive(true)
                    .xp(0)
                    .streakCount(0)
                    .build();
        } else {
            if (user.getGoogleId() != null && !user.getGoogleId().equals(googleId)) {
                throw new AppException(ErrorCode.UNAUTHENTICATED);
            }
            if (user.getGoogleId() == null) {
                if ("ROLE_ADMIN".equalsIgnoreCase(user.getRole())) {
                    throw new AppException(ErrorCode.UNAUTHENTICATED);
                }
                if (user.getPasswordHash() != null && !user.getPasswordHash().isBlank()) {
                    throw new AppException(
                            ErrorCode.EMAIL_ALREADY_EXISTS,
                            "Email này đã đăng ký bằng mật khẩu. Vui lòng đăng nhập bằng mật khẩu hoặc đặt lại mật khẩu.");
                }
                user.setGoogleId(googleId);
            }
        }

        if (!user.isActive()) {
            throw new AppException(ErrorCode.USER_LOCKED, user.getBannedReason());
        }

        if (pictureUrl != null && !pictureUrl.equals(user.getAvatarUrl())) {
            user.setAvatarUrl(pictureUrl);
        }
        user = userRepository.save(user);
        return buildAuthResponse(user);
    }

    @Override
    @Transactional(readOnly = true)
    public AuthResponse authenticateAdmin(AdminLoginRequest req) {
        String input = req.getUsernameOrEmail() != null ? req.getUsernameOrEmail().trim() : "";
        String password = req.getPassword() != null ? req.getPassword() : "";

        if (input.isBlank() || password.isBlank()) {
            throw new AppException(ErrorCode.INVALID_CREDENTIALS);
        }

        String normalizedEmail = input.toLowerCase();
        Users user = userRepository.findByEmail(normalizedEmail)
                .or(() -> userRepository.findByUsername(input).filter(u -> "ROLE_ADMIN".equalsIgnoreCase(u.getRole())))
                .or(() -> {
                    if ("admin".equalsIgnoreCase(input) || "dapcode_admin".equalsIgnoreCase(input)) {
                        return userRepository.findByUsername("admin")
                                .filter(u -> "ROLE_ADMIN".equalsIgnoreCase(u.getRole()))
                                .or(() -> userRepository.findByUsername("dapcode_admin")
                                        .filter(u -> "ROLE_ADMIN".equalsIgnoreCase(u.getRole())))
                                .or(() -> userRepository.findByEmail("admin@dapcode.io")
                                        .filter(u -> "ROLE_ADMIN".equalsIgnoreCase(u.getRole())));
                    }
                    if ("admin@lietcode.io".equalsIgnoreCase(input)) {
                        return userRepository.findByEmail("admin@dapcode.io")
                                .filter(u -> "ROLE_ADMIN".equalsIgnoreCase(u.getRole()));
                    }
                    return java.util.Optional.empty();
                })
                .orElseThrow(() -> new AppException(ErrorCode.INVALID_CREDENTIALS));

        if (!"ROLE_ADMIN".equalsIgnoreCase(user.getRole())) {
            throw new AppException(ErrorCode.INVALID_CREDENTIALS);
        }

        boolean passwordMatches = user.getPasswordHash() != null
                && !user.getPasswordHash().isBlank()
                && passwordEncoder.matches(password, user.getPasswordHash());

        if (!passwordMatches) {
            throw new AppException(ErrorCode.INVALID_CREDENTIALS);
        }

        if (!user.isActive()) {
            throw new AppException(ErrorCode.USER_LOCKED, user.getBannedReason());
        }

        return buildAuthResponse(user);
    }

    private AuthResponse buildAuthResponse(Users user) {
        String genToken = jwtTokenProvider.generateToken(user);
        return AuthResponse.builder()
                .token(genToken)
                .user(UserSummaryDto.builder()
                        .id(user.getId())
                        .username(user.getUsername())
                        .email(user.getEmail())
                        .avatarUrl(user.getAvatarUrl())
                        .role(user.getRole())
                        .xp(user.getXp())
                        .streakCount(user.getStreakCount())
                        .build())
                .build();
    }

    private String resolveGoogleUsername(String rawName, String email) {
        String base = (rawName != null && !rawName.isBlank()) ? rawName.trim() : email.substring(0, email.indexOf('@'));
        if (base.length() > 40) {
            base = base.substring(0, 40).trim();
        }
        if (base.isBlank() || RESERVED_USERNAMES.contains(base.toLowerCase())) {
            base = "user";
        }
        String candidate = base;
        while (userRepository.existsByUsername(candidate)) {
            candidate = base + "_" + UUID.randomUUID().toString().substring(0, 6);
        }
        return candidate;
    }

    private String resolveUniqueUsername(String rawUsername, String email) {
        if (rawUsername != null && !rawUsername.isBlank()) {
            String clean = rawUsername.trim();
            if (RESERVED_USERNAMES.contains(clean.toLowerCase()) || userRepository.existsByUsername(clean)) {
                throw new AppException(ErrorCode.USERNAME_ALREADY_EXISTS);
            }
            return clean;
        }
        String base = email.substring(0, email.indexOf('@'));
        if (base.length() > 40) {
            base = base.substring(0, 40);
        }
        if (base.isBlank() || RESERVED_USERNAMES.contains(base.toLowerCase())) {
            base = "user";
        }
        String candidate = base;
        while (userRepository.existsByUsername(candidate)) {
            candidate = base + "_" + UUID.randomUUID().toString().substring(0, 6);
        }
        return candidate;
    }

    @Override
    @Transactional
    public AuthResponse register(RegisterRequest req) {
        String email = req.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new AppException(ErrorCode.EMAIL_ALREADY_EXISTS);
        }

        String username = resolveUniqueUsername(req.getUsername(), email);

        Users user = Users.builder()
                .username(username)
                .email(email)
                .passwordHash(passwordEncoder.encode(req.getPassword()))
                .role("ROLE_USER")
                .isActive(true)
                .xp(0)
                .streakCount(0)
                .build();

        user = userRepository.save(user);
        return buildAuthResponse(user);
    }

    @Override
    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest req) {
        String email = req.getEmail().trim().toLowerCase();
        Users user = userRepository.findByEmail(email)
                .orElseThrow(() -> new AppException(
                        ErrorCode.INVALID_CREDENTIALS, "Email hoặc mật khẩu không chính xác"));

        if (user.getPasswordHash() == null || user.getPasswordHash().isBlank()
                || !passwordEncoder.matches(req.getPassword(), user.getPasswordHash())) {
            throw new AppException(
                    ErrorCode.INVALID_CREDENTIALS, "Email hoặc mật khẩu không chính xác");
        }

        if (!user.isActive()) {
            throw new AppException(ErrorCode.USER_LOCKED, user.getBannedReason());
        }

        return buildAuthResponse(user);
    }

    @Override
    @Transactional
    public String requestPasswordResetOtp(ForgotPasswordRequest req) {
        String genericMsg = "Nếu email tồn tại trong hệ thống, mã OTP 6 số đã được gửi (hiệu lực 5 phút).";
        String email = req.getEmail().trim().toLowerCase();

        Users found = userRepository.findByEmail(email).orElse(null);
        if (found == null || !found.isActive()) {
            return genericMsg;
        }

        Users user = userRepository.findByIdForUpdate(found.getId()).orElse(found);
        if (!user.isActive()) {
            return genericMsg;
        }

        boolean inCooldown = passwordResetRepository.findTopByUserIdOrderByCreatedAtDesc(user.getId())
                .map(lastOtp -> lastOtp.getCreatedAt() != null
                        && lastOtp.getCreatedAt().plusSeconds(OTP_RESEND_COOLDOWN_SECONDS).isAfter(Instant.now()))
                .orElse(false);
        if (inCooldown) {
            return genericMsg;
        }

        passwordResetRepository.invalidateAllActiveByUserId(user.getId());

        String rawOtp = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
        PasswordResetOtp otpEntity = PasswordResetOtp.builder()
                .user(user)
                .otpHash(passwordEncoder.encode(rawOtp))
                .expiresAt(Instant.now().plus(OTP_EXPIRY_MINUTES, ChronoUnit.MINUTES))
                .failedAttempts(0)
                .used(false)
                .build();
        passwordResetRepository.save(otpEntity);

        String targetEmail = user.getEmail();
        String targetUsername = user.getUsername();
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    emailService.sendPasswordResetOtp(targetEmail, targetUsername, rawOtp);
                }
            });
        } else {
            emailService.sendPasswordResetOtp(targetEmail, targetUsername, rawOtp);
        }
        return genericMsg;
    }

    @Override
    @Transactional(noRollbackFor = AppException.class)
    public String resetPasswordWithOtp(ResetPasswordRequest req) {
        String email = req.getEmail().trim().toLowerCase();
        Users found = userRepository.findByEmail(email)
                .orElseThrow(() -> new AppException(ErrorCode.OTP_INVALID));
        Users user = userRepository.findByIdForUpdate(found.getId()).orElse(found);

        PasswordResetOtp otpRecord = passwordResetRepository
                .findTopByUserIdAndUsedFalseOrderByCreatedAtDesc(user.getId())
                .orElseThrow(() -> new AppException(ErrorCode.OTP_INVALID));

        if (Instant.now().isAfter(otpRecord.getExpiresAt())) {
            otpRecord.setUsed(true);
            passwordResetRepository.save(otpRecord);
            throw new AppException(ErrorCode.OTP_INVALID, "Mã OTP đã hết hạn. Vui lòng yêu cầu gửi mã mới.");
        }

        if (otpRecord.getFailedAttempts() >= MAX_OTP_FAILED_ATTEMPTS) {
            otpRecord.setUsed(true);
            passwordResetRepository.save(otpRecord);
            throw new AppException(ErrorCode.OTP_TOO_MANY_ATTEMPTS);
        }

        if (!passwordEncoder.matches(req.getOtp().trim(), otpRecord.getOtpHash())) {
            int attempts = otpRecord.getFailedAttempts() + 1;
            otpRecord.setFailedAttempts(attempts);
            if (attempts >= MAX_OTP_FAILED_ATTEMPTS) {
                otpRecord.setUsed(true);
            }
            passwordResetRepository.save(otpRecord);

            if (attempts >= MAX_OTP_FAILED_ATTEMPTS) {
                throw new AppException(ErrorCode.OTP_TOO_MANY_ATTEMPTS);
            }
            throw new AppException(
                    ErrorCode.OTP_INVALID,
                    "Mã OTP không chính xác (còn " + (MAX_OTP_FAILED_ATTEMPTS - attempts) + " lần thử).");
        }

        if (!user.isActive()) {
            throw new AppException(ErrorCode.USER_LOCKED, user.getBannedReason());
        }

        user.setPasswordHash(passwordEncoder.encode(req.getNewPassword()));
        user.setPasswordChangedAt(Instant.now());
        userRepository.save(user);

        passwordResetRepository.invalidateAllActiveByUserId(user.getId());

        return "Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.";
    }
}
