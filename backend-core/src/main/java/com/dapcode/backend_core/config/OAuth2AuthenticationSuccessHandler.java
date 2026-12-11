package com.dapcode.backend_core.config;

import java.io.IOException;
import java.util.Set;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import com.dapcode.backend_core.entity.Users;
import com.dapcode.backend_core.repository.UserRepository;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Component
@Slf4j
@RequiredArgsConstructor
public class OAuth2AuthenticationSuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    private static final Set<String> RESERVED_USERNAMES = Set.of("admin", "dapcode_admin", "administrator", "root");

    private final UserRepository userRepository;
    private final JwtTokenProvider jwtTokenProvider;

    @Value("${app.oauth2.redirect-uri:http://localhost:5173/auth/callback}")
    private String redirectUri;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response,
            Authentication authentication) throws IOException, ServletException {
        OAuth2User oAuth2User = (OAuth2User) authentication.getPrincipal();

        String rawEmail = oAuth2User.getAttribute("email");
        String name = oAuth2User.getAttribute("name");
        String picture = oAuth2User.getAttribute("picture");
        String googleId = oAuth2User.getAttribute("sub");
        Object emailVerifiedAttr = oAuth2User.getAttribute("email_verified");
        boolean emailVerified = Boolean.TRUE.equals(emailVerifiedAttr)
                || "true".equalsIgnoreCase(String.valueOf(emailVerifiedAttr));

        if (!emailVerified || rawEmail == null || rawEmail.isBlank() || googleId == null || googleId.isBlank()) {
            redirectWithError(request, response, "Email Google chưa được xác thực.");
            return;
        }

        String email = rawEmail.trim().toLowerCase();
        Users user = userRepository.findByGoogleId(googleId)
                .or(() -> userRepository.findByEmail(email))
                .orElse(null);

        if (user == null) {
            user = Users.builder()
                    .username(resolveUniqueUsername(name, email))
                    .email(email)
                    .googleId(googleId)
                    .avatarUrl(picture)
                    .role("ROLE_USER")
                    .isActive(true)
                    .xp(0)
                    .streakCount(0)
                    .build();
        } else {
            if (user.getGoogleId() != null && !user.getGoogleId().equals(googleId)) {
                redirectWithError(request, response, "Tài khoản Google không khớp với tài khoản đã liên kết.");
                return;
            }
            if (user.getGoogleId() == null) {
                if ("ROLE_ADMIN".equalsIgnoreCase(user.getRole())) {
                    redirectWithError(request, response, "Tài khoản quản trị vui lòng đăng nhập bằng mật khẩu.");
                    return;
                }
                if (user.getPasswordHash() != null && !user.getPasswordHash().isBlank()) {
                    redirectWithError(request, response, "Email này đã đăng ký bằng mật khẩu. Vui lòng đăng nhập bằng mật khẩu.");
                    return;
                }
                user.setGoogleId(googleId);
            }
        }

        if (!user.isActive()) {
            log.warn("Login blocked: user account is locked/inactive: email={}", email);
            String banReason = (user.getBannedReason() != null && !user.getBannedReason().isBlank())
                    ? user.getBannedReason()
                    : "Vi phạm quy định và điều khoản sử dụng";

            String bannedUrl = UriComponentsBuilder.fromUriString(redirectUri)
                    .queryParam("banned", "true")
                    .queryParam("reason", banReason)
                    .queryParam("email", user.getEmail())
                    .encode()
                    .build()
                    .toUriString();

            getRedirectStrategy().sendRedirect(request, response, bannedUrl);
            return;
        }

        if (picture != null && !picture.equals(user.getAvatarUrl())) {
            user.setAvatarUrl(picture);
        }
        user = userRepository.save(user);

        String token = jwtTokenProvider.generateToken(user);
        String targetUrl = UriComponentsBuilder.fromUriString(redirectUri)
                .queryParam("token", token)
                .build().toUriString();

        getRedirectStrategy().sendRedirect(request, response, targetUrl);
    }

    private void redirectWithError(HttpServletRequest request, HttpServletResponse response, String message)
            throws IOException {
        String errorUrl = UriComponentsBuilder.fromUriString(redirectUri)
                .queryParam("error", message)
                .encode()
                .build()
                .toUriString();
        getRedirectStrategy().sendRedirect(request, response, errorUrl);
    }

    private String resolveUniqueUsername(String rawName, String email) {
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
}
