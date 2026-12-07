import type { WhatsAppMessage } from '../types';

export const INITIAL_WA_MESSAGES: WhatsAppMessage[] = [];

export function formatWaPhone(rawPhone?: string | null): string {
  const digits = String(rawPhone || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function generateWaLink(phone: string, message: string): string {
  const formatted = formatWaPhone(phone);
  if (!formatted) return '#';
  return `https://wa.me/${formatted}?text=${encodeURIComponent(message || '')}`;
}
