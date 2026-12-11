package com.dapcode.backend_core.config;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import com.dapcode.backend_core.common.ErrorCode;
import com.dapcode.backend_core.dto.auth.AdminLoginRequest;
import com.dapcode.backend_core.entity.Users;
import com.dapcode.backend_core.exception.AppException;
import com.dapcode.backend_core.repository.PasswordResetRepository;
import com.dapcode.backend_core.repository.UserRepository;
import com.dapcode.backend_core.service.auth.AuthServiceImpl;
import com.dapcode.backend_core.service.mail.EmailService;

class JwtAndAuthSecurityTest {

    private JwtTokenProvider tokenProvider;
    private UserRepository userRepository;
    private JwtAuthenticationFilter jwtFilter;
    private PasswordEncoder passwordEncoder;
    private AuthServiceImpl authService;

    @BeforeEach
    void setUp() {
        tokenProvider = new JwtTokenProvider();
        ReflectionTestUtils.setField(tokenProvider, "jwtSecret",
                "dapcode-unit-test-secret-key-at-least-256-bits-long-1234567890");
        ReflectionTestUtils.setField(tokenProvider, "jwtExpiration", 3600000L);

        userRepository = mock(UserRepository.class);
        jwtFilter = new JwtAuthenticationFilter(tokenProvider, userRepository);
        passwordEncoder = new BCryptPasswordEncoder();
        authService = new AuthServiceImpl(
                userRepository,
                tokenProvider,
                passwordEncoder,
                mock(PasswordResetRepository.class),
                mock(EmailService.class));
        SecurityContextHolder.clearContext();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Query param ?token= chỉ được chấp nhận trên endpoint SSE /stream, bị bỏ qua trên REST endpoint thường")
    void jwtFilter_QueryParamToken_OnlyAcceptedOnStreamEndpoints() throws Exception {
        Users activeUser = Users.builder()
                .id(UUID.randomUUID())
                .username("student01")
                .email("student01@dapcode.io")
                .role("ROLE_USER")
                .isActive(true)
                .build();
        String jwt = tokenProvider.generateToken(activeUser);
        when(userRepository.findById(activeUser.getId())).thenReturn(Optional.of(activeUser));

        // 1. Non-stream endpoint with ?token= MUST NOT authenticate
        MockHttpServletRequest restReq = new MockHttpServletRequest("GET", "/api/v1/submissions/history");
        restReq.setParameter("token", jwt);
        jwtFilter.doFilterInternal(restReq, new MockHttpServletResponse(), new MockFilterChain());
        assertNull(SecurityContextHolder.getContext().getAuthentication());

        // 2. SSE /stream endpoint with ?token= MUST authenticate
        MockHttpServletRequest sseReq = new MockHttpServletRequest("GET",
                "/api/v1/submissions/" + UUID.randomUUID() + "/stream");
        sseReq.setParameter("token", jwt);
        jwtFilter.doFilterInternal(sseReq, new MockHttpServletResponse(), new MockFilterChain());
        assertNotNull(SecurityContextHolder.getContext().getAuthentication());
        assertEquals(activeUser, SecurityContextHolder.getContext().getAuthentication().getPrincipal());
    }

    @Test
    @DisplayName("Bearer header hợp lệ xác thực thành công nhưng tài khoản bị khóa bị chặn tại Filter")
    void jwtFilter_BearerHeader_RejectsLockedUser() throws Exception {
        Users lockedUser = Users.builder()
                .id(UUID.randomUUID())
                .username("banned01")
                .email("banned01@dapcode.io")
                .role("ROLE_USER")
                .isActive(false)
                .build();
        String jwt = tokenProvider.generateToken(lockedUser);
        when(userRepository.findById(lockedUser.getId())).thenReturn(Optional.of(lockedUser));

        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/v1/users/me");
        req.addHeader("Authorization", "Bearer " + jwt);
        jwtFilter.doFilterInternal(req, new MockHttpServletResponse(), new MockFilterChain());

        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    void jwtFilter_RejectsTokenIssuedBeforePasswordChange() throws Exception {
        Users user = Users.builder()
                .id(UUID.randomUUID())
                .username("resetuser")
                .email("resetuser@dapcode.io")
                .role("ROLE_USER")
                .isActive(true)
                .build();
        String oldJwt = tokenProvider.generateToken(user);
        user.setPasswordChangedAt(java.time.Instant.now().plusSeconds(5));
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));

        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/v1/users/me");
        req.addHeader("Authorization", "Bearer " + oldJwt);
        jwtFilter.doFilterInternal(req, new MockHttpServletResponse(), new MockFilterChain());

        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    @DisplayName("authenticateAdmin chặn ROLE_USER, chặn admin bị khóa với USER_LOCKED, và chặn mật khẩu plaintext không phải BCrypt")
    void authenticateAdmin_EnforcesRoleLockAndBcrypt() {
        Users normalUser = Users.builder()
                .email("user@dapcode.io")
                .passwordHash(passwordEncoder.encode("admin123"))
                .role("ROLE_USER")
                .isActive(true)
                .build();
        when(userRepository.findByEmail("user@dapcode.io")).thenReturn(Optional.of(normalUser));

        AppException ex1 = assertThrows(AppException.class,
                () -> authService.authenticateAdmin(new AdminLoginRequest("user@dapcode.io", "admin123")));
        assertEquals(ErrorCode.INVALID_CREDENTIALS, ex1.getErrorCode());

        Users lockedAdmin = Users.builder()
                .email("admin@dapcode.io")
                .passwordHash(passwordEncoder.encode("admin123"))
                .role("ROLE_ADMIN")
                .isActive(false)
                .build();
        when(userRepository.findByEmail("admin@dapcode.io")).thenReturn(Optional.of(lockedAdmin));

        AppException ex2 = assertThrows(AppException.class,
                () -> authService.authenticateAdmin(new AdminLoginRequest("admin@dapcode.io", "admin123")));
        assertEquals(ErrorCode.USER_LOCKED, ex2.getErrorCode());

        Users plaintextAdmin = Users.builder()
                .email("plain@dapcode.io")
                .passwordHash("admin123")
                .role("ROLE_ADMIN")
                .isActive(true)
                .build();
        when(userRepository.findByEmail("plain@dapcode.io")).thenReturn(Optional.of(plaintextAdmin));

        AppException ex3 = assertThrows(AppException.class,
                () -> authService.authenticateAdmin(new AdminLoginRequest("plain@dapcode.io", "admin123")));
        assertEquals(ErrorCode.INVALID_CREDENTIALS, ex3.getErrorCode());
    }
}
