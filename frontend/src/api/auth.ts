import { apiClient } from './client';
import { AdminUser, LoginResponse } from '../types';

export const loginAdmin = async (credentials: { email: string; password: string }): Promise<LoginResponse> => {
  const response = await apiClient.post<LoginResponse>('/auth/login', credentials);
  return response.data;
};

export const getAdminProfile = async (): Promise<AdminUser> => {
  const response = await apiClient.get<{ success: boolean; data: AdminUser }>('/auth/me');
  return response.data.data;
};

export type PasswordFlow = 'forgot' | 'change';
const base = '/auth/password/';

export async function requestCode(flow: PasswordFlow, value: string) {
  const payload = flow === 'forgot' ? { email: value } : { currentPassword: value };
  const response = await apiClient.post<{ cooldown: number; digits: number }>(base + flow + '/request', payload);
  return response.data;
}

export async function verifyCode(flow: PasswordFlow, email: string, code: string) {
  const payload = flow === 'forgot' ? { email, code } : { code };
  const response = await apiClient.post<{ grant: string }>(base + flow + '/verify', payload);
  return response.data.grant;
}

export async function savePassword(flow: PasswordFlow | 'setup', grant: string, newPassword: string) {
  const endpoint = flow === 'setup' ? 'setup' : flow + '/complete';
  await apiClient.post(base + endpoint, { grant, newPassword });
}
