import { useState, useEffect } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import {
  Sparkles,
  User,
  Mail,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Lock,
  Eye,
  EyeOff,
  Shield,
  ArrowLeft,
  LogIn,
  UserPlus,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import {
  loginAdmin,
  loginWithEmail,
  registerWithEmail,
  requestPasswordResetOtp,
  resetPasswordWithOtp,
} from '../api/auth';
import DapcodeLogo from './DapcodeLogo';

const GOOGLE_ICON = (
  <svg width={16} height={16} viewBox="0 0 24 24">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
    />
  </svg>
);

export default function AuthModal({ isOpen, onClose, onLoginSuccess, promptMessage }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot-email' | 'forgot-reset' | 'admin'
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [otp, setOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode('login');
      setErrorMsg(null);
      setSuccessMsg(null);
      setIsLoading(false);
      setEmail('');
      setPassword('');
      setUsername('');
      setConfirmPassword('');
      setOtp('');
      setResendCooldown(0);
      setAdminUsername('');
      setAdminPassword('');
      setShowPassword(false);
      setShowConfirmPassword(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleClose = () => {
    setMode('login');
    setErrorMsg(null);
    setSuccessMsg(null);
    onClose();
  };

  const switchMode = (nextMode, { keepSuccess = false } = {}) => {
    setMode(nextMode);
    setErrorMsg(null);
    if (!keepSuccess) setSuccessMsg(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const completeAuth = (data, fallbackUser = {}) => {
    if (!data?.token) {
      throw new Error('Không nhận được token xác thực từ máy chủ.');
    }
    localStorage.setItem('dapcode_token', data.token);
    const userObj = { ...fallbackUser, ...(data.user || {}) };
    if (!userObj.name && userObj.username) {
      userObj.name = userObj.username;
    }
    localStorage.setItem('dapcode_user', JSON.stringify(userObj));
    if (onLoginSuccess) onLoginSuccess(userObj);
    window.dispatchEvent(new Event('dapcode-auth-change'));
    setIsLoading(false);
    handleClose();
  };

  const handleAuthError = (err, fallbackMsg) => {
    setIsLoading(false);
    if (err?.response?.data?.code === 1008) {
      handleClose();
      return;
    }
    const msg = err?.response?.data?.message || err?.message || fallbackMsg;
    setErrorMsg(msg);
  };

  const handleGoogleLogin = () => {
    setIsLoading(true);
    setErrorMsg(null);
    const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const returnUrl = currentPath.startsWith('/auth/callback') ? '/roadmap' : currentPath;
    sessionStorage.setItem('dapcode_auth_return', returnUrl);
    localStorage.setItem('dapcode_auth_return', returnUrl);
    const backendOrigin = import.meta.env.VITE_BACKEND_URL || '';
    window.location.href = `${backendOrigin}/oauth2/authorization/google`;
  };

  const handleEmailLoginSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ email và mật khẩu!');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await loginWithEmail(cleanEmail, password);
      const data = res?.data || res;
      completeAuth(data, { email: cleanEmail });
    } catch (err) {
      console.error('Lỗi đăng nhập email:', err);
      handleAuthError(err, 'Email hoặc mật khẩu không chính xác!');
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    const cleanUsername = username.trim();

    if (!cleanEmail || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ email và mật khẩu!');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Mật khẩu phải có ít nhất 6 ký tự!');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp!');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await registerWithEmail({
        username: cleanUsername || undefined,
        email: cleanEmail,
        password,
      });
      const data = res?.data || res;
      completeAuth(data, { email: cleanEmail, username: cleanUsername || cleanEmail.split('@')[0] });
    } catch (err) {
      console.error('Lỗi đăng ký tài khoản:', err);
      handleAuthError(err, 'Không thể tạo tài khoản. Vui lòng thử lại!');
    }
  };

  const handleForgotSendOtp = async (e) => {
    if (e) e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Vui lòng nhập địa chỉ email đã đăng ký!');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await requestPasswordResetOtp(cleanEmail);
      const msg =
        (typeof res?.data === 'string' && res.data) ||
        res?.message ||
        'Nếu email tồn tại trong hệ thống, mã OTP 6 số đã được gửi (hiệu lực 5 phút).';
      setIsLoading(false);
      setOtp('');
      setPassword('');
      setConfirmPassword('');
      setResendCooldown(60);
      setSuccessMsg(msg);
      switchMode('forgot-reset', { keepSuccess: true });
    } catch (err) {
      console.error('Lỗi gửi OTP quên mật khẩu:', err);
      handleAuthError(err, 'Không thể gửi mã OTP. Vui lòng thử lại sau!');
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    const cleanOtp = otp.trim();

    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrorMsg('Mã OTP phải gồm đúng 6 chữ số!');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Mật khẩu mới phải có ít nhất 6 ký tự!');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp!');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await resetPasswordWithOtp({
        email: cleanEmail,
        otp: cleanOtp,
        newPassword: password,
      });
      const msg =
        (typeof res?.data === 'string' && res.data) ||
        'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.';
      setIsLoading(false);
      setPassword('');
      setConfirmPassword('');
      setOtp('');
      setSuccessMsg(msg);
      switchMode('login', { keepSuccess: true });
    } catch (err) {
      console.error('Lỗi đặt lại mật khẩu:', err);
      handleAuthError(err, 'Mã OTP không chính xác hoặc đã hết hạn!');
    }
  };

  const handleAdminLoginSubmit = async (e) => {
    e.preventDefault();
    if (!adminUsername.trim() || !adminPassword.trim()) {
      setErrorMsg('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu!');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await loginAdmin(adminUsername.trim(), adminPassword.trim());
      const data = res?.data || res;
      completeAuth(data, { username: adminUsername.trim(), role: 'ROLE_ADMIN' });
    } catch (err) {
      console.error('Lỗi đăng nhập admin:', err);
      handleAuthError(err, 'Tài khoản hoặc mật khẩu không chính xác!');
    }
  };

  const isAdminMode = mode === 'admin';
  const isRegisterMode = mode === 'register';
  const isForgotMode = mode === 'forgot-email' || mode === 'forgot-reset';

  return (
    <Modal show={isOpen} onHide={handleClose} centered style={{ zIndex: 1060 }}>
      <Modal.Body className="position-relative p-4">
        <button
          type="button"
          className="btn-close position-absolute top-0 end-0 m-3"
          aria-label="Đóng"
          onClick={handleClose}
        />

        {isForgotMode ? (
          <>
            <div className="text-center mb-3">
              <div
                className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-3 bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25"
                style={{ width: 44, height: 44 }}
              >
                <KeyRound size={20} />
              </div>
              <h2 className="fs-base fw-semibold text-body-emphasis mb-0">
                {mode === 'forgot-email' ? 'Quên mật khẩu' : 'Nhập mã OTP & Mật khẩu mới'}
              </h2>
              <p className="mt-1 mb-0 fs-xs text-body-secondary">
                {mode === 'forgot-email'
                  ? 'Nhập email tài khoản của bạn để nhận mã xác thực OTP 6 số.'
                  : `Nhập mã 6 số đã gửi tới ${email.trim()} (hiệu lực 5 phút).`}
              </p>
            </div>

            {successMsg && (
              <div className="alert alert-success mb-3 p-3 rounded-3 fs-xs d-flex align-items-start gap-2">
                <CheckCircle2 size={16} className="flex-shrink-0 mt-1" />
                <span>{successMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div className="alert alert-danger mb-3 p-3 rounded-3 fs-xs d-flex align-items-start gap-2">
                <AlertCircle size={16} className="flex-shrink-0 mt-1" />
                <span>{errorMsg}</span>
              </div>
            )}

            {mode === 'forgot-email' ? (
              <form onSubmit={handleForgotSendOtp} className="d-flex flex-column gap-3">
                <div>
                  <label className="form-label fs-xs fw-medium text-body-secondary mb-1">
                    Email đã đăng ký
                  </label>
                  <div className="position-relative">
                    <div
                      className="pe-none position-absolute top-50 translate-middle-y d-flex text-body-secondary"
                      style={{ left: 12 }}
                    >
                      <Mail size={15} />
                    </div>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="ban@example.com"
                      className="form-control ps-5 py-2 fs-xs"
                      autoFocus
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn btn-primary w-100 d-flex align-items-center justify-content-center gap-2 py-2 fs-xs fw-semibold"
                >
                  {isLoading ? <Spinner animation="border" size="sm" /> : <Mail size={15} />}
                  <span>Gửi mã OTP</span>
                </button>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => switchMode('login')}
                  className="btn btn-ghost border-0 w-100 py-1 fs-xs text-body-secondary d-flex align-items-center justify-content-center gap-1"
                >
                  <ArrowLeft size={14} />
                  <span>Quay lại đăng nhập</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPasswordSubmit} className="d-flex flex-column gap-3">
                <div>
                  <div className="d-flex align-items-center justify-content-between mb-1">
                    <label className="form-label fs-xs fw-medium text-body-secondary mb-0">
                      Mã OTP (6 chữ số)
                    </label>
                    <button
                      type="button"
                      disabled={isLoading || resendCooldown > 0}
                      onClick={handleForgotSendOtp}
                      className="btn btn-link p-0 border-0 fs-2xs text-primary text-decoration-none d-inline-flex align-items-center gap-1"
                    >
                      <RefreshCw size={11} />
                      <span>{resendCooldown > 0 ? `Gửi lại (${resendCooldown}s)` : 'Gửi lại mã'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => {
                      setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setErrorMsg(null);
                    }}
                    placeholder="000000"
                    className="form-control text-center font-monospace fw-semibold fs-base py-2"
                    style={{ letterSpacing: '0.45em' }}
                    autoFocus
                  />
                </div>

                <div>
                  <label className="form-label fs-xs fw-medium text-body-secondary mb-1">
                    Mật khẩu mới <span className="text-body-tertiary fw-normal">(tối thiểu 6 ký tự)</span>
                  </label>
                  <div className="position-relative">
                    <div
                      className="pe-none position-absolute top-50 translate-middle-y d-flex text-body-secondary"
                      style={{ left: 12 }}
                    >
                      <Lock size={15} />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="••••••••"
                      className="form-control ps-5 pe-5 py-2 fs-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="btn btn-link position-absolute end-0 top-50 translate-middle-y p-2 text-body-secondary text-decoration-none border-0"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="form-label fs-xs fw-medium text-body-secondary mb-1">
                    Xác nhận mật khẩu mới
                  </label>
                  <div className="position-relative">
                    <div
                      className="pe-none position-absolute top-50 translate-middle-y d-flex text-body-secondary"
                      style={{ left: 12 }}
                    >
                      <Lock size={15} />
                    </div>
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="Nhập lại mật khẩu mới"
                      className="form-control ps-5 pe-5 py-2 fs-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="btn btn-link position-absolute end-0 top-50 translate-middle-y p-2 text-body-secondary text-decoration-none border-0"
                      tabIndex={-1}
                    >
                      {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn btn-primary w-100 d-flex align-items-center justify-content-center gap-2 py-2 fs-xs fw-semibold"
                >
                  {isLoading ? <Spinner animation="border" size="sm" /> : <KeyRound size={15} />}
                  <span>Đặt lại mật khẩu</span>
                </button>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => switchMode('forgot-email')}
                  className="btn btn-ghost border-0 w-100 py-1 fs-xs text-body-secondary d-flex align-items-center justify-content-center gap-1"
                >
                  <ArrowLeft size={14} />
                  <span>Đổi email khác</span>
                </button>
              </form>
            )}
          </>
        ) : !isAdminMode ? (
          <>
            <div className="text-center mb-3">
              <div
                className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-3 bg-body-tertiary border"
                style={{ width: 48, height: 48 }}
              >
                <DapcodeLogo size="lg" />
              </div>
              <h2 className="fs-base fw-semibold text-body-emphasis mb-0">
                {isRegisterMode ? 'Tạo tài khoản LiệtCode' : 'Đăng nhập vào LiệtCode'}
              </h2>
              <p className="mt-1 mb-0 fs-xs text-body-secondary">
                {isRegisterMode
                  ? 'Bắt đầu luyện thuật toán, lưu tiến độ và tích lũy điểm XP.'
                  : 'Lưu chuỗi streak, lịch sử nộp bài và theo dõi tiến độ luyện tập.'}
              </p>
            </div>

            <div className="nav nav-pills nav-soft d-flex bg-body-tertiary rounded-2 p-1 mb-3">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`nav-link flex-grow-1 justify-content-center fs-xs ${!isRegisterMode ? 'active' : ''}`}
              >
                <LogIn size={14} />
                <span>Đăng nhập</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`nav-link flex-grow-1 justify-content-center fs-xs ${isRegisterMode ? 'active' : ''}`}
              >
                <UserPlus size={14} />
                <span>Đăng ký</span>
              </button>
            </div>

            {promptMessage && (
              <div className="mb-3 d-flex align-items-start gap-2 rounded-3 border border-primary-subtle bg-primary-subtle text-primary-emphasis p-3 fs-xs">
                <AlertCircle size={16} className="flex-shrink-0 mt-1" />
                <span>{promptMessage}</span>
              </div>
            )}

            {successMsg && (
              <div className="alert alert-success mb-3 p-3 rounded-3 fs-xs d-flex align-items-start gap-2">
                <CheckCircle2 size={16} className="flex-shrink-0 mt-1" />
                <span>{successMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div className="alert alert-danger mb-3 p-3 rounded-3 fs-xs d-flex align-items-start gap-2">
                <AlertCircle size={16} className="flex-shrink-0 mt-1" />
                <span>{errorMsg}</span>
              </div>
            )}

            {!isRegisterMode ? (
              <form onSubmit={handleEmailLoginSubmit} className="d-flex flex-column gap-3">
                <div>
                  <label className="form-label fs-xs fw-medium text-body-secondary mb-1">
                    Email
                  </label>
                  <div className="position-relative">
                    <div
                      className="pe-none position-absolute top-50 translate-middle-y d-flex text-body-secondary"
                      style={{ left: 12 }}
                    >
                      <Mail size={15} />
                    </div>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="ban@example.com"
                      className="form-control ps-5 py-2 fs-xs"
                      autoFocus
                    />
                  </div>
                </div>

                <div>
                  <div className="d-flex align-items-center justify-content-between mb-1">
                    <label className="form-label fs-xs fw-medium text-body-secondary mb-0">
                      Mật khẩu
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot-email')}
                      className="btn btn-link p-0 border-0 fs-2xs text-primary text-decoration-none"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>
                  <div className="position-relative">
                    <div
                      className="pe-none position-absolute top-50 translate-middle-y d-flex text-body-secondary"
                      style={{ left: 12 }}
                    >
                      <Lock size={15} />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="••••••••"
                      className="form-control ps-5 pe-5 py-2 fs-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="btn btn-link position-absolute end-0 top-50 translate-middle-y p-2 text-body-secondary text-decoration-none border-0"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn btn-primary w-100 d-flex align-items-center justify-content-center gap-2 py-2 fs-xs fw-semibold"
                >
                  {isLoading ? <Spinner animation="border" size="sm" /> : <LogIn size={15} />}
                  <span>Đăng nhập</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="d-flex flex-column gap-3">
                <div>
                  <label className="form-label fs-xs fw-medium text-body-secondary mb-1">
                    Tên đăng nhập <span className="text-body-tertiary fw-normal">(tùy chọn)</span>
                  </label>
                  <div className="position-relative">
                    <div
                      className="pe-none position-absolute top-50 translate-middle-y d-flex text-body-secondary"
                      style={{ left: 12 }}
                    >
                      <User size={15} />
                    </div>
                    <input
                      type="text"
                      maxLength={50}
                      autoComplete="username"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="Để trống sẽ tự lấy từ email"
                      className="form-control ps-5 py-2 fs-xs"
                      autoFocus
                    />
                  </div>
                </div>

                <div>
                  <label className="form-label fs-xs fw-medium text-body-secondary mb-1">
                    Email *
                  </label>
                  <div className="position-relative">
                    <div
                      className="pe-none position-absolute top-50 translate-middle-y d-flex text-body-secondary"
                      style={{ left: 12 }}
                    >
                      <Mail size={15} />
                    </div>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="ban@example.com"
                      className="form-control ps-5 py-2 fs-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="form-label fs-xs fw-medium text-body-secondary mb-1">
                    Mật khẩu * <span className="text-body-tertiary fw-normal">(tối thiểu 6 ký tự)</span>
                  </label>
                  <div className="position-relative">
                    <div
                      className="pe-none position-absolute top-50 translate-middle-y d-flex text-body-secondary"
                      style={{ left: 12 }}
                    >
                      <Lock size={15} />
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="••••••••"
                      className="form-control ps-5 pe-5 py-2 fs-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="btn btn-link position-absolute end-0 top-50 translate-middle-y p-2 text-body-secondary text-decoration-none border-0"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="form-label fs-xs fw-medium text-body-secondary mb-1">
                    Xác nhận mật khẩu *
                  </label>
                  <div className="position-relative">
                    <div
                      className="pe-none position-absolute top-50 translate-middle-y d-flex text-body-secondary"
                      style={{ left: 12 }}
                    >
                      <Lock size={15} />
                    </div>
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="Nhập lại mật khẩu"
                      className="form-control ps-5 pe-5 py-2 fs-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="btn btn-link position-absolute end-0 top-50 translate-middle-y p-2 text-body-secondary text-decoration-none border-0"
                      tabIndex={-1}
                    >
                      {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn btn-primary w-100 d-flex align-items-center justify-content-center gap-2 py-2 fs-xs fw-semibold"
                >
                  {isLoading ? <Spinner animation="border" size="sm" /> : <UserPlus size={15} />}
                  <span>Tạo tài khoản</span>
                </button>
              </form>
            )}

            <div className="d-flex align-items-center gap-2 my-3 text-body-secondary fs-2xs fw-medium text-uppercase">
              <hr className="flex-grow-1 my-0" />
              <span>hoặc</span>
              <hr className="flex-grow-1 my-0" />
            </div>

            <div className="d-flex flex-column gap-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={handleGoogleLogin}
                className="btn btn-ghost border w-100 d-flex align-items-center justify-content-center gap-2 py-2 fs-xs"
              >
                {GOOGLE_ICON}
                <span>Tiếp tục với Google</span>
              </button>

              <button
                type="button"
                disabled={isLoading}
                onClick={() => switchMode('admin')}
                className="btn btn-link p-1 border-0 fs-2xs text-body-secondary text-decoration-none d-flex align-items-center justify-content-center gap-1"
              >
                <ShieldCheck size={13} className="text-primary" />
                <span>Đăng nhập quyền Quản trị viên (Admin)</span>
              </button>
            </div>

            <div className="mt-3 d-flex align-items-center justify-content-center gap-2 fs-2xs text-body-secondary">
              <ShieldCheck size={14} className="text-success" />
              <span>Bảo mật an toàn qua BCrypt, JWT & Spring Security</span>
            </div>
          </>
        ) : (
          <>
            <div className="text-center mb-3">
              <div
                className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-3 bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25"
                style={{ width: 44, height: 44 }}
              >
                <Shield size={22} />
              </div>
              <h2 className="fs-base fw-semibold text-body-emphasis mb-0">Đăng nhập Quản trị viên</h2>
              <p className="mt-1 mb-0 fs-xs text-body-secondary">
                Nhập tài khoản quản trị để truy cập trang quản lý hệ thống.
              </p>
            </div>

            {errorMsg && (
              <div className="alert alert-danger mb-3 p-3 rounded-3 fs-xs d-flex align-items-start gap-2">
                <AlertCircle size={16} className="flex-shrink-0 mt-1" />
                <div>
                  <div className="fw-semibold">Đăng nhập thất bại:</div>
                  <div>{errorMsg}</div>
                </div>
              </div>
            )}

            <form onSubmit={handleAdminLoginSubmit} className="d-flex flex-column gap-3">
              <div>
                <label className="form-label fs-xs fw-medium text-body-secondary mb-1">
                  Tên đăng nhập / Email
                </label>
                <div className="position-relative">
                  <div
                    className="pe-none position-absolute top-50 translate-middle-y d-flex text-body-secondary"
                    style={{ left: 12 }}
                  >
                    <User size={15} />
                  </div>
                  <input
                    type="text"
                    required
                    value={adminUsername}
                    onChange={(e) => {
                      setAdminUsername(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="Nhập tên đăng nhập hoặc email quản trị"
                    className="form-control ps-5 py-2 fs-xs"
                    autoFocus
                  />
                </div>
              </div>

              <div>
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <label className="form-label fs-xs fw-medium text-body-secondary mb-0">
                    Mật khẩu
                  </label>
                  {import.meta.env.DEV && (
                    <button
                      type="button"
                      onClick={() => {
                        setAdminUsername(import.meta.env.VITE_DEV_ADMIN_EMAIL || 'admin');
                        setAdminPassword(import.meta.env.VITE_DEV_ADMIN_PASSWORD || 'admin123');
                        setErrorMsg(null);
                      }}
                      className="btn btn-link p-0 border-0 fs-2xs text-primary d-flex align-items-center gap-1 text-decoration-none"
                    >
                      <Sparkles size={11} />
                      <span>Điền mẫu (Dev)</span>
                    </button>
                  )}
                </div>
                <div className="position-relative">
                  <div
                    className="pe-none position-absolute top-50 translate-middle-y d-flex text-body-secondary"
                    style={{ left: 12 }}
                  >
                    <Lock size={15} />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={adminPassword}
                    onChange={(e) => {
                      setAdminPassword(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="••••••••"
                    className="form-control ps-5 pe-5 py-2 fs-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="btn btn-link position-absolute end-0 top-50 translate-middle-y p-2 text-body-secondary text-decoration-none border-0"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="btn btn-primary w-100 d-flex align-items-center justify-content-center gap-2 py-2 fs-xs fw-semibold mt-1"
              >
                {isLoading ? <Spinner animation="border" size="sm" /> : <ShieldCheck size={16} />}
                <span>Đăng nhập Admin</span>
              </button>

              <button
                type="button"
                disabled={isLoading}
                onClick={() => switchMode('login')}
                className="btn btn-ghost border-0 w-100 py-1 fs-xs text-body-secondary d-flex align-items-center justify-content-center gap-1"
              >
                <ArrowLeft size={14} />
                <span>Quay lại đăng nhập học viên</span>
              </button>
            </form>
          </>
        )}
      </Modal.Body>
    </Modal>
  );
}
