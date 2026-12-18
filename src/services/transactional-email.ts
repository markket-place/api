/**
 * Shared helpers for transactional email sends (nodemailer / SMTP plugin).
 *
 * Transactional paths deliberately use the Strapi email plugin (SMTP/Zoho),
 * not the SendGrid marketing helper. Marketing email stays in sendgrid-marketing.ts.
 */

export function getPlatformFromEmail(): string {
  return process.env.SMTP_FROM_EMAIL
    || process.env.SENDGRID_FROM_EMAIL
    || 'noreply@markket.place';
}

export function getMailDomain(): string {
  return process.env.MARKKET_EMAIL_DOMAIN
    || process.env.MAIL_DOMAIN
    || process.env.EMAIL_DOMAIN
    || process.env.SENDGRID_REPLY_TO_EMAIL?.split('@')[1]
    || 'markket.place';
}

export function escapeHtmlText(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function humanizeEnum(value: unknown): string {
  return String(value || '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function normalizeEmail(value: unknown): string | null {
  const input = String(value ?? '').trim().toLowerCase();
  if (!input) return null;
  const match = input.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? match[0].toLowerCase() : null;
}

export interface TransactionalEmailInput {
  to: string | string[];
  subject: string;
  text?: string;
  html: string;
  replyTo?: string;
  from?: string;
  attachments?: Array<{ filename: string; content: Buffer; contentType?: string }>;
  headers?: Record<string, string>;
}

/**
 * Send a transactional email through the Strapi email plugin.
 * Non-throwing: logs failures and returns false so callers never fail a write.
 */
export async function sendTransactionalEmail(
  strapi: any,
  input: TransactionalEmailInput,
  logContext: string,
): Promise<boolean> {
  try {
    await strapi.plugin('email').service('email').send({
      to: input.to,
      from: input.from || getPlatformFromEmail(),
      ...(input.replyTo ? { replyTo: input.replyTo } : {}),
      subject: input.subject,
      ...(input.text ? { text: input.text } : {}),
      html: input.html,
      ...(input.attachments?.length ? { attachments: input.attachments } : {}),
      ...(input.headers && Object.keys(input.headers).length > 0 ? { headers: input.headers } : {}),
    });
    return true;
  } catch (error: any) {
    strapi.log.warn(`[email] ${logContext} failed (non-fatal)`, {
      to: Array.isArray(input.to) ? input.to.length : input.to,
      error: error?.message,
    });
    return false;
  }
}
