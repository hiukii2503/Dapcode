import api from './client';

export const loginWithEmail = async (email, password) => {
  return await api.post('/auth/login', { email, password });
};

export const registerWithEmail = async ({ username, email, password }) => {
  return await api.post('/auth/register', { username, email, password });
};

export const requestPasswordResetOtp = async (email) => {
  return await api.post('/auth/forgot-password', { email });
};

export const resetPasswordWithOtp = async ({ email, otp, newPassword }) => {
  return await api.post('/auth/reset-password', { email, otp, newPassword });
};

export const loginWithGoogle = async (idToken) => {
  return await api.post('/auth/google', { idToken });
};

export const getCurrentUser = async () => {
  return await api.get('/users/me');
};

export const loginAdmin = async (usernameOrEmail, password) => {
  return await api.post('/auth/admin-login', { usernameOrEmail, password });
};
