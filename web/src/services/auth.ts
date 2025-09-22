import { http } from '@/services/http';

export type Me = { id: string; displayName: string; email?: string } | null;

export async function getMe(): Promise<Me> {
  try {
    return await http<Me>('/me', { method: 'GET' });
  } catch {
    return null;
  }
}