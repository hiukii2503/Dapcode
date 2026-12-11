package com.dapcode.backend_core.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.dapcode.backend_core.entity.Users;
import com.dapcode.backend_core.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Component
@RequiredArgsConstructor
@Slf4j
public class AdminInitializer implements ApplicationRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.username:dapcode_admin}")
    private String adminUsername;

    @Value("${app.admin.email:admin@dapcode.io}")
    private String adminEmail;

    @Value("${app.admin.password:admin123}")
    private String adminPassword;

    @Value("${app.admin.seed-enabled:true}")
    private boolean seedEnabled;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!seedEnabled || adminEmail == null || adminEmail.isBlank() || adminPassword == null || adminPassword.isBlank()) {
            return;
        }

        String normalizedEmail = adminEmail.trim().toLowerCase();
        String normalizedUsername = adminUsername.trim();

        Users admin = userRepository.findByEmail(normalizedEmail)
                .or(() -> userRepository.findByUsername(normalizedUsername))
                .orElse(null);

        if (admin == null) {
            admin = Users.builder()
                    .username(normalizedUsername)
                    .email(normalizedEmail)
                    .passwordHash(passwordEncoder.encode(adminPassword))
                    .role("ROLE_ADMIN")
                    .avatarUrl("https://api.dicebear.com/7.x/bottts/svg?seed=" + normalizedUsername)
                    .xp(9999)
                    .streakCount(30)
                    .isActive(true)
                    .build();
            userRepository.save(admin);
            log.info("[AdminInitializer] Initialized root admin: {}", normalizedEmail);
        } else if ("ROLE_ADMIN".equalsIgnoreCase(admin.getRole())) {
            if (admin.getPasswordHash() == null || admin.getPasswordHash().isBlank()
                    || !admin.getPasswordHash().startsWith("$2")) {
                admin.setPasswordHash(passwordEncoder.encode(adminPassword));
                userRepository.save(admin);
                log.info("[AdminInitializer] Updated BCrypt password for admin: {}", admin.getEmail());
            }
        }
    }
}

