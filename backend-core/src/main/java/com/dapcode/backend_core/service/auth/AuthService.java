package com.dapcode.backend_core.service.auth;

import com.dapcode.backend_core.dto.auth.AuthResponse;
import com.dapcode.backend_core.dto.auth.ForgotPasswordRequest;
import com.dapcode.backend_core.dto.auth.LoginGoogleRequest;
import com.dapcode.backend_core.dto.auth.LoginRequest;
import com.dapcode.backend_core.dto.auth.RegisterRequest;
import com.dapcode.backend_core.dto.auth.ResetPasswordRequest;

public interface AuthService {
    AuthResponse authenticateWithGoogle(LoginGoogleRequest req);

    AuthResponse authenticateAdmin(com.dapcode.backend_core.dto.auth.AdminLoginRequest req);

    AuthResponse register(RegisterRequest req);

    AuthResponse login(LoginRequest req);

    String requestPasswordResetOtp(ForgotPasswordRequest req);

    String resetPasswordWithOtp(ResetPasswordRequest req);
}
