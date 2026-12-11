package com.dapcode.backend_core.service.mail;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailService {
    private final ObjectProvider<JavaMailSender> mailProvider;

    @Value("${spring.mail.username:}")
    private String mailUsername;

    @Value("${spring.mail.password:}")
    private String mailPassword;

    @Value("${app.mail.dev-log-otp:false}")
    private boolean devLogOtp;

    @Async
    public void sendPasswordResetOtp(String toEmail, String username, String otp) {
        JavaMailSender mailSender = mailProvider.getIfAvailable();
        if (mailSender == null || mailUsername == null || mailUsername.isBlank()
                || mailPassword == null || mailPassword.isBlank()) {
            if (devLogOtp) {
                log.warn("[DEV MAIL] OTP reset cho {}: {}", toEmail, otp);
            } else {
                log.warn("SMTP chưa cấu hình đầy đủ MAIL_USERNAME/MAIL_PASSWORD, bỏ qua gửi email tới {}", toEmail);
            }
            return;
        }

        try {
            SimpleMailMessage mes = new SimpleMailMessage();
            mes.setFrom(mailUsername);
            mes.setTo(toEmail);
            mes.setSubject("[LiệtCode] Mã OTP đặt lại mật khẩu");
            mes.setText("""
                    Xin chào %s,

                    Mã OTP đặt lại mật khẩu tài khoản LiệtCode của bạn là: %s

                    Mã có hiệu lực trong 5 phút và chỉ sử dụng được 1 lần.
                    Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.
                    """.formatted(username != null ? username : "bạn", otp));

            mailSender.send(mes);
            log.info("Đã gửi email OTP đặt lại mật khẩu tới {}", toEmail);
        } catch (Exception ex) {
            log.error("Gửi email OTP thất bại tới {}: {}", toEmail, ex.getMessage());
        }
    }
}
