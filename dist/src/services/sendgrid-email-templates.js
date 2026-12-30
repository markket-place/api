"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildWelcomeEmailHtml = buildWelcomeEmailHtml;
exports.buildInviteEmailHtml = buildInviteEmailHtml;
exports.buildStoreOwnerCongratsEmailHtml = buildStoreOwnerCongratsEmailHtml;
exports.buildInviteAcceptedEmailHtml = buildInviteAcceptedEmailHtml;
const email_template_1 = require("../api/markket/services/notification/email.template");
const EMAIL_DEFAULTS = {
    APP_URL: 'https://markket.place',
    SUPPORT_EMAIL: 'support@markket.place',
};
function escapeHtml(value) {
    const raw = String(value ?? '');
    return raw
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
function escapeHtmlWithBreaks(value) {
    return escapeHtml(value).replace(/\r?\n/g, '<br/>');
}
function normalizeUrl(value) {
    const input = String(value || '').trim();
    if (!input)
        return '';
    try {
        return new URL(input).toString();
    }
    catch {
        return '';
    }
}
function button(href, label) {
    return `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 6px 0;">
      <tr>
        <td bgcolor="#2547D0" style="border-radius:2px;">
          <a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 22px;font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:bold;letter-spacing:0.8px;text-transform:uppercase;color:#ffffff;text-decoration:none;border-radius:2px;">${escapeHtml(label)}</a>
        </td>
      </tr>
    </table>
  `.trim();
}
function storeShell(storeName, slug, documentId, domain = EMAIL_DEFAULTS.APP_URL, headerMessage = '') {
    return {
        title: storeName,
        slug,
        documentId,
        favicon: { url: '' },
        settings: {
            email_header_message: headerMessage,
            store_name_override: storeName,
            welcome_email_text: '',
            dashboard_url: '',
            domain,
        },
    };
}
function buildWelcomeEmailHtml(input) {
    const { storeName, storeDomain, welcomeMessage, supportEmail = EMAIL_DEFAULTS.SUPPORT_EMAIL, unsubscribeUrl, } = input;
    const safeStoreName = escapeHtml(storeName || 'Markkët');
    const safeSupportEmail = escapeHtml(supportEmail);
    const safeWelcomeMessage = escapeHtmlWithBreaks(welcomeMessage || '');
    const safeUnsubscribeUrl = normalizeUrl(unsubscribeUrl);
    const safeStoreDomain = normalizeUrl(storeDomain || EMAIL_DEFAULTS.APP_URL) || EMAIL_DEFAULTS.APP_URL;
    const supportMailto = `mailto:${safeSupportEmail}`;
    const defaultWelcomeMessage = safeWelcomeMessage || 'Good things are on the way: new drops, stories, and updates picked just for you. Glad you\'re here.';
    const content = `
    <p style="margin:0 0 14px 0;">${defaultWelcomeMessage}</p>
    <p style="margin:0 0 10px 0;"><strong>What to expect</strong></p>
    <ul style="margin:0 0 14px 0;padding-left:18px;font-size:15px;line-height:1.8;">
      <li>Fresh products and curated picks</li>
      <li>Events, launches, and key updates from the store</li>
      <li>Useful stuff only: no spam, no filler</li>
    </ul>
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.7;">Need a hand? Reach us at <a href="${supportMailto}" style="color:#2547D0;">${safeSupportEmail}</a>.</p>
    ${safeUnsubscribeUrl ? `<p style="margin:0 0 8px 0;font-size:13px;color:#5C616A;">Don't want these emails? <a href="${safeUnsubscribeUrl}" style="color:#5C616A;">Manage your subscription</a>.</p>` : ''}
    ${button(safeStoreDomain, 'Visit store')}
  `;
    return (0, email_template_1.emailLayout)({
        title: "You're subscribed",
        content,
        label: null,
        store: storeShell(safeStoreName, 'newsletter', 'newsletter', safeStoreDomain, "Welcome! You're now subscribed."),
    });
}
function buildInviteEmailHtml(input) {
    const { storeName, storeSlug, invitedByName, magicLinkUrl, isResend = false } = input;
    const safeStoreName = escapeHtml(storeName);
    const safeStoreSlug = escapeHtml(storeSlug);
    const safeInvitedBy = escapeHtml(invitedByName);
    const safeMagicLink = normalizeUrl(magicLinkUrl);
    const content = `
    <p style="margin:0 0 14px 0;">${isResend
        ? (safeInvitedBy ? `<strong>${safeInvitedBy}</strong> sent you a fresh invite link.` : 'A fresh invite link is ready for you.')
        : (safeInvitedBy ? `<strong>${safeInvitedBy}</strong> invited you to help manage this store on Markketplace.` : 'You are invited to help manage this store on Markketplace.')}</p>
    ${safeMagicLink ? button(safeMagicLink, isResend ? 'Open new invite link' : 'Verify invite and continue') : ''}
    ${safeMagicLink ? `<p style="margin:0 0 14px 0;font-size:13px;color:#5C616A;word-break:break-all;">${safeMagicLink}</p>` : ''}
    <p style="margin:0 0 8px 0;font-size:13px;color:#5C616A;">This invite expires in 24 hours and can only be used once.</p>
    <p style="margin:0;font-size:13px;color:#5C616A;">If you weren't expecting this, you can safely ignore it.</p>
  `;
    return (0, email_template_1.emailLayout)({
        title: isResend ? 'New invite link' : 'Editor invite',
        content,
        label: null,
        store: storeShell(safeStoreName, safeStoreSlug || 'invite', 'store-invite'),
    });
}
function buildStoreOwnerCongratsEmailHtml(input) {
    const { ownerName, storeName, storeSlug, isFirstStore = false, introLine, adviceLine, } = input;
    const defaultIntro = isFirstStore
        ? 'Your store is live, the layout is set, and the first chapter is ready to be written.'
        : 'Your new store is live and ready for visitors. A few thoughtful updates will make it feel complete fast.';
    const defaultAdvice = 'Start with one clear homepage message, one story or product, and one small update that feels unmistakably yours.';
    const safeOwnerName = escapeHtml(ownerName);
    const safeStoreName = escapeHtml(storeName);
    const safeStoreSlug = escapeHtml(storeSlug);
    const content = `
    <p style="margin:0 0 14px 0;">${safeOwnerName ? `Congrats, ${safeOwnerName}. ` : 'Congrats. '}Your store has been ${isFirstStore ? 'created and linked to your account' : 'created'}.</p>
    <p style="margin:0 0 14px 0;">${escapeHtmlWithBreaks(introLine || defaultIntro)}</p>
    <p style="margin:0 0 14px 0;font-size:15px;"><strong>Opening moves</strong></p>
    <ul style="margin:0 0 14px 0;padding-left:18px;font-size:15px;line-height:1.8;">
      <li>Tell the story &mdash; share what makes this store worth remembering.</li>
      <li>Publish one thing &mdash; add a product, event, or article.</li>
      <li>Share the link &mdash; send the store to one person who should see it first.</li>
    </ul>
    <p style="margin:0 0 14px 0;">${escapeHtmlWithBreaks(adviceLine || defaultAdvice)}</p>
    ${button(EMAIL_DEFAULTS.APP_URL, 'Open Markketplace')}
    <p style="margin:0;font-size:13px;color:#5C616A;">Need help? Reply anytime to <a href="mailto:${EMAIL_DEFAULTS.SUPPORT_EMAIL}" style="color:#5C616A;">${EMAIL_DEFAULTS.SUPPORT_EMAIL}</a>.</p>
  `;
    return (0, email_template_1.emailLayout)({
        title: 'Your store is live',
        content,
        label: null,
        store: storeShell(safeStoreName, safeStoreSlug || 'store', 'store-owner-onboarding', EMAIL_DEFAULTS.APP_URL, 'Your store is live!'),
    });
}
function buildInviteAcceptedEmailHtml(input) {
    const { memberName, storeName, storeSlug, invitedByName } = input;
    const safeMemberName = escapeHtml(memberName);
    const safeStoreName = escapeHtml(storeName);
    const safeStoreSlug = escapeHtml(storeSlug);
    const safeInvitedBy = escapeHtml(invitedByName);
    const content = `
    <p style="margin:0 0 14px 0;">${safeMemberName ? `You're in, ${safeMemberName}. ` : "You're in. "}${safeInvitedBy ? `<strong>${safeInvitedBy}</strong> added you as an editor on ` : 'You have been added as an editor on '}<strong>${safeStoreName}</strong>.</p>
    <p style="margin:0 0 10px 0;"><strong>What you can do now</strong></p>
    <ul style="margin:0 0 14px 0;padding-left:18px;font-size:15px;line-height:1.8;">
      <li>Create and publish articles, pages, and products</li>
      <li>Manage events and respond to RSVPs</li>
      <li>Upload media and update store content</li>
    </ul>
    ${button(EMAIL_DEFAULTS.APP_URL, 'Open dashboard')}
    <p style="margin:0;font-size:13px;color:#5C616A;">If you weren't expecting this access, reply and we'll sort it out.</p>
  `;
    return (0, email_template_1.emailLayout)({
        title: `You've joined ${safeStoreName}`,
        content,
        label: null,
        store: storeShell(safeStoreName, safeStoreSlug || 'store', 'store-invite-accepted', EMAIL_DEFAULTS.APP_URL, 'Welcome to the team'),
    });
}
