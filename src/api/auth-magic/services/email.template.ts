/** Markket notification emails: shared layout, mono receipt style. */
import { emailLayout, Store } from '../../markket/services/notification/email.template';
import { escapeHtmlText } from '../../../services/transactional-email';

/**
 * Magic Link Email Template - same code for register or login
 */
export const MagicLinkHTML = (email: string, url: string, store: any) => {
  const storeName = store?.settings?.store_name_override || store?.title || 'Markkët';
  const safeUrl = escapeHtmlText(url);
  const content = `
    <p style="margin:0 0 14px 0;">Hi <strong>${escapeHtmlText(email)}</strong>, use the secure link below to continue.</p>
    <p style="margin:0 0 14px 0;font-family:'Courier New',Courier,monospace;font-size:12px;line-height:1.7;color:#71717a;word-break:break-all;">${safeUrl}</p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 6px 0;">
      <tr>
        <td bgcolor="#18181b" style="border-radius:2px;">
          <a href="${safeUrl}" class="mk-btn" style="display:inline-block;padding:12px 22px;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;letter-spacing:0.8px;text-transform:uppercase;color:#ffffff;text-decoration:none;border-radius:2px;">Continue</a>
        </td>
      </tr>
    </table>
    <p style="margin:16px 0 0 0;font-size:13px;line-height:1.7;color:#71717a;">This link stays valid for 15 minutes. If you did not request it, you can safely ignore this email.</p>
  `;
  return emailLayout({ content, title: 'Sign in', store, label: storeName });
};

/**
 * Account Created Notification - first time users of magic link
 */
export const AccountCreatedHTML = (email: string, store: Store) => {
  const dashboardUrl = store?.settings?.dashboard_url
    || new URL('/tienda', store?.settings?.domain || 'https://markket.place/').toString();
  const customWelcome = store?.settings?.welcome_email_text;
  const content = `
    <p style="margin:0 0 14px 0;">Hi <strong>${escapeHtmlText(email)}</strong> — your account is ready.</p>
    <p style="margin:0 0 14px 0;">${escapeHtmlText(customWelcome || 'Web publishing platform for nice people. Start by creating a store and adding some pictures.')}</p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 6px 0;">
      <tr>
        <td bgcolor="#18181b" style="border-radius:2px;">
          <a href="${escapeHtmlText(dashboardUrl)}" class="mk-btn" style="display:inline-block;padding:12px 22px;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;letter-spacing:0.8px;text-transform:uppercase;color:#ffffff;text-decoration:none;border-radius:2px;">Open dashboard</a>
        </td>
      </tr>
    </table>
    <p style="margin:16px 0 0 0;font-size:13px;line-height:1.7;color:#71717a;">Questions? Reach us at <a href="mailto:markket@caliman.org" style="color:#18181b;">markket@caliman.org</a>.</p>
  `;
  const title = `Welcome to ${store?.title || 'Markkët'}`;
  return emailLayout({ content, title, store });
};
