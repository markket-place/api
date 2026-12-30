"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AccountCreatedHTML = exports.MagicLinkHTML = void 0;
/** Markket notification emails: shared layout, mono receipt style. */
const email_template_1 = require("../../markket/services/notification/email.template");
const transactional_email_1 = require("../../../services/transactional-email");
/**
 * Magic Link Email Template - same code for register or login
 */
const MagicLinkHTML = (email, url, store) => {
    const storeName = store?.settings?.store_name_override || store?.title || 'Markkët';
    const safeUrl = (0, transactional_email_1.escapeHtmlText)(url);
    const content = `
    <p style="margin:0 0 14px 0;">Hi <strong>${(0, transactional_email_1.escapeHtmlText)(email)}</strong>, use the secure link below to continue.</p>
    <p style="margin:0 0 14px 0;font-family:'Courier New',Courier,monospace;font-size:12px;line-height:1.7;color:#5C616A;word-break:break-all;">${safeUrl}</p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 6px 0;">
      <tr>
        <td bgcolor="#2547D0" style="border-radius:2px;">
          <a href="${safeUrl}" class="mk-btn" style="display:inline-block;padding:12px 22px;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;letter-spacing:0.8px;text-transform:uppercase;color:#ffffff;text-decoration:none;border-radius:2px;">Continue</a>
        </td>
      </tr>
    </table>
    <p style="margin:16px 0 0 0;font-size:13px;line-height:1.7;color:#5C616A;">This link stays valid for 15 minutes. If you did not request it, you can safely ignore this email.</p>
  `;
    return (0, email_template_1.emailLayout)({ content, title: 'Sign in', store, label: storeName });
};
exports.MagicLinkHTML = MagicLinkHTML;
/**
 * Account Created Notification - first time users of magic link
 */
const AccountCreatedHTML = (email, store) => {
    const dashboardUrl = store?.settings?.dashboard_url
        || new URL('/tienda', store?.settings?.domain || 'https://markket.place/').toString();
    const customWelcome = store?.settings?.welcome_email_text;
    const content = `
    <p style="margin:0 0 14px 0;">Hi <strong>${(0, transactional_email_1.escapeHtmlText)(email)}</strong> — your account is ready.</p>
    <p style="margin:0 0 14px 0;">${(0, transactional_email_1.escapeHtmlText)(customWelcome || 'Web publishing platform for nice people. Start by creating a store and adding some pictures.')}</p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 6px 0;">
      <tr>
        <td bgcolor="#2547D0" style="border-radius:2px;">
          <a href="${(0, transactional_email_1.escapeHtmlText)(dashboardUrl)}" class="mk-btn" style="display:inline-block;padding:12px 22px;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;letter-spacing:0.8px;text-transform:uppercase;color:#ffffff;text-decoration:none;border-radius:2px;">Open dashboard</a>
        </td>
      </tr>
    </table>
    <p style="margin:16px 0 0 0;font-size:13px;line-height:1.7;color:#5C616A;">Questions? Reach us at <a href="mailto:markket@caliman.org" style="color:#2547D0;">markket@caliman.org</a>.</p>
  `;
    const title = `Welcome to ${store?.title || 'Markkët'}`;
    return (0, email_template_1.emailLayout)({ content, title, store });
};
exports.AccountCreatedHTML = AccountCreatedHTML;
