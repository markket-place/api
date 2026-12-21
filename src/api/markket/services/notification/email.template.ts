import { buildReceiptUrl } from '../../../../services/receipt-url';

export type Store = {
  title: string;
  slug: string;
  documentId: string;
  favicon: {
    url: string;
  },
  settings: {
    email_header_message: string;
    store_name_override: string;
    welcome_email_text: string;
    dashboard_url: string;
    domain: string;
    email_footer?: string;
    email_theme?: Record<string, any>;
    branding?: Record<string, any>;
  }
};

export interface OrderExtensionEntry {
  key?: string;
  config?: {
    source?: string;
    slug?: string;
    slot?: string | null;
    is_active?: boolean;
    items?: unknown;
    meta?: Record<string, any>;
    media?: Array<{
      url?: string | null;
      name?: string | null;
      alternativeText?: string | null;
      mime?: string | null;
    }>;
  };
}

type EmailLayout = {
  content: string;
  title: string;
  store?: Store;
  /** Override the eyebrow/badge label. Pass null to hide entirely. Defaults to store name. */
  label?: string | null;
};

type EmailTheme = {
  shellBackground: string;
  cardBackground: string;
  panelBackground: string;
  textColor: string;
  mutedTextColor: string;
  primaryColor: string;
  secondaryColor: string;
  tertiaryColor: string;
  borderColor: string;
  inkBackground: string;
  softSecondaryBackground: string;
  softTertiaryBackground: string;
};

function escapeHtml(value: any): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveTheme(store?: Store): EmailTheme {
  const emailTheme = store?.settings?.email_theme || {};
  const branding = store?.settings?.branding || {};

  return {
    shellBackground: emailTheme.backgroundColor || branding.backgroundColor || '#FAF9F7',
    cardBackground: emailTheme.cardBackgroundColor || branding.cardBackgroundColor || '#FFFFFF',
    panelBackground: emailTheme.panelBackgroundColor || branding.panelBackgroundColor || '#F2F1EE',
    textColor: emailTheme.textColor || branding.textColor || '#1B1D21',
    mutedTextColor: emailTheme.mutedTextColor || branding.mutedTextColor || '#8A8F98',
    primaryColor: emailTheme.primaryColor || branding.primaryColor || '#2547D0',
    secondaryColor: emailTheme.secondaryColor || branding.secondaryColor || '#5E97C4',
    tertiaryColor: emailTheme.tertiaryColor || branding.tertiaryColor || '#8FC1E8',
    borderColor: emailTheme.borderColor || branding.borderColor || '#E4E3DF',
    inkBackground: emailTheme.inkBackground || branding.inkBackground || '#1B1D21',
    softSecondaryBackground: emailTheme.softSecondaryBackground || branding.softSecondaryBackground || '#EAF4FB',
    softTertiaryBackground: emailTheme.softTertiaryBackground || branding.softTertiaryBackground || '#E8EEFB',
  };
}

const SERIF = "Georgia,'Times New Roman',Times,serif";
const SANS = "Arial,Helvetica,sans-serif";
const MONO = "'Courier New',Courier,monospace";

function renderEyebrow(text: string, theme: EmailTheme): string {
  return `<div style="font-family:${MONO};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${theme.mutedTextColor};font-weight:bold;margin:0 0 10px 0;">${escapeHtml(text)}</div>`;
}

function renderButton(label: string, href: string, theme: EmailTheme, fill: 'primary' | 'secondary' = 'primary'): string {
  const background = fill === 'secondary' ? theme.cardBackground : theme.primaryColor;
  const color = fill === 'secondary' ? theme.textColor : '#ffffff';
  const border = fill === 'secondary' ? `border:1px solid ${theme.borderColor};` : '';
  return `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 6px 0;">
      <tr>
        <td bgcolor="${background}" style="${border}border-radius:2px;">
          <a class="mk-btn" href="${href}" style="display:inline-block;padding:12px 22px;font-family:${SANS};font-size:13px;font-weight:bold;letter-spacing:0.8px;text-transform:uppercase;color:${color};text-decoration:none;border-radius:2px;">${escapeHtml(label)}</a>
        </td>
      </tr>
    </table>
  `.replace(/\n\s+/g, '\n').trim();
}

function renderInfoPanel(title: string, body: string, theme: EmailTheme): string {
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0;background:${theme.panelBackground};border-top:2px solid ${theme.inkBackground};border-bottom:1px solid ${theme.borderColor};">
      <tr>
        <td style="padding:18px 20px;">
          <div style="font-family:${MONO};font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:${theme.mutedTextColor};font-weight:bold;margin:0 0 10px 0;">${escapeHtml(title)}</div>
          <div style="font-family:${SANS};font-size:15px;line-height:1.7;color:${theme.textColor};">${body}</div>
        </td>
      </tr>
    </table>
  `.replace(/\n\s+/g, '\n').trim();
}

/**
 * Shared transactional email layout.
 * Simple monochrome receipt style: header, rule, content, footer.
 * @param props.content - HTML from the email being sent
 * @param props.title - Title property for the email
 * @param props.store - Store & settings to override template content
 */
export const emailLayout = ({ content, title, store, label }: EmailLayout) => {
  const logoUrl = store?.favicon?.url;
  const preheader = store?.settings?.email_header_message || `Thank you for using ${store?.title || 'Markkët'}!`;
  const storeName = store?.settings?.store_name_override || store?.title || 'Markkët';
  const storeUrl = (store?.settings?.domain || 'https://markket.place').replace(/\/$/, '');
  const footerText = store?.settings?.email_footer || `Visit ${storeName} for more updates.`;
  const theme = resolveTheme(store);
  // label=undefined → use storeName; label=null → hide eyebrow; label=string → use that string
  const resolvedLabel = label === undefined ? storeName : label;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width,initial-scale=1.0">
      <title>${escapeHtml(title)} - ${escapeHtml(storeName)}</title>
      <style>
        body { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
        .mk-btn { text-decoration: none !important; }
        @media (max-width: 600px) {
          .mk-shell { padding: 14px 8px !important; }
          .mk-pad { padding-left: 18px !important; padding-right: 18px !important; }
          .mk-title { font-size: 26px !important; }
          .mk-content { font-size: 16px !important; }
          .mk-btn { display: block !important; text-align: center !important; }
        }
      </style>
    </head>
    <body style="margin:0;padding:0;background:${theme.shellBackground};color:${theme.textColor};font-family:${SANS};">
      <span style="display:none;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escapeHtml(preheader)}</span>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${theme.shellBackground}" style="background-color:${theme.shellBackground};">
        <tr>
          <td align="center" class="mk-shell" style="padding:24px 12px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${theme.cardBackground}" style="max-width:640px;margin:0 auto;background-color:${theme.cardBackground};border:1px solid ${theme.borderColor};">
              <tr>
                <td class="mk-pad" style="padding:26px 32px 14px 32px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td valign="middle">
                        ${logoUrl ? `<img src="${logoUrl}" alt="${escapeHtml(storeName)}" style="display:block;height:28px;max-width:140px;border:0;outline:none;text-decoration:none;margin:0 0 12px 0;">` : ''}
                        ${resolvedLabel !== null ? renderEyebrow(resolvedLabel, theme) : ''}
                        <div style="font-family:${SERIF};font-size:20px;line-height:1.2;color:${theme.textColor};letter-spacing:-0.2px;margin:0;">${escapeHtml(storeName)}</div>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td class="mk-pad" style="padding:0 32px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr><td height="2" bgcolor="${theme.inkBackground}" style="font-size:0;line-height:0;height:2px;background:${theme.inkBackground};">&nbsp;</td></tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td class="mk-pad" style="padding:24px 32px 8px 32px;">
                  <div class="mk-title" style="font-family:${SERIF};font-size:32px;line-height:1.15;color:${theme.textColor};margin:0 0 16px 0;letter-spacing:-0.4px;">${escapeHtml(title)}</div>
                  <div class="mk-content" style="font-family:${SANS};font-size:16px;line-height:1.7;color:${theme.textColor};">${content || ''}</div>
                </td>
              </tr>
              <tr>
                <td class="mk-pad" style="padding:8px 32px 26px 32px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${theme.borderColor};">
                    <tr>
                      <td style="padding-top:14px;font-family:${SANS};font-size:13px;line-height:1.6;color:${theme.mutedTextColor};">
                        ${escapeHtml(footerText)}
                      </td>
                    </tr>
                    <tr>
                      <td style="padding-top:6px;font-family:${MONO};font-size:11px;line-height:1.6;color:${theme.mutedTextColor};letter-spacing:1px;text-transform:uppercase;">
                        <a href="${escapeHtml(storeUrl)}" style="color:${theme.mutedTextColor};text-decoration:underline;">${escapeHtml(storeUrl.replace(/^https?:\/\//, ''))}</a>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `.replace(/\n\s+/g, '\n').replace(/^\n|\n$/g, '');
};

function humanizeSlug(slug?: string): string {
  if (!slug) return 'Included with your order';
  const normalized = slug.replace(/^widget:[^:]+:/, '').trim();
  if (normalized === 'download_pdf') return 'Download PDF';

  return normalized
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Can read store, product & price extensions to display or interact after purchase */
export function renderExtensionBlocks(order: any, theme: any): string {
  const extensions: OrderExtensionEntry[] = Array.isArray(order?.extensions)
    ? order.extensions
    : [];

  const widgetExtensions = extensions.filter(
    (ext) =>
      ext?.config?.is_active !== false &&
      (ext?.config?.source === 'product.widget' || ext?.key?.startsWith('widget:'))
  );

  if (widgetExtensions.length === 0) {
    return '';
  }

  return widgetExtensions
    .map((ext) => {
      const cfg = ext.config ?? {};
      const meta = cfg.meta && typeof cfg.meta === 'object' ? cfg.meta : {};
      const heading =
        meta.title || meta.heading || meta.label || humanizeSlug(cfg.slug);
      const subtitle = meta.description || meta.subtitle || '';

      const rawItems = Array.isArray(cfg.items)
        ? cfg.items
        : cfg.items && typeof cfg.items === 'object'
          ? Object.values(cfg.items)
          : [];

      const actionLinks = rawItems
        .filter((item): item is Record<string, any> => Boolean(item && typeof item === 'object'))
        .map((item) => {
          const url = item.url || item.href || item.link;
          const label = item.label || item.title || item.name || 'Open link';
          const note = item.description || item.subtitle || '';
          if (!url || typeof url !== 'string') return '';
          return `
            <div style="margin:0 0 10px 0;">
              ${renderButton(escapeHtml(String(label)), url, theme)}
              ${note ? `<p style="margin:4px 0 0 0;font-size:12px;color:${theme.mutedTextColor};">${escapeHtml(String(note))}</p>` : ''}
            </div>
          `;
        })
        .filter(Boolean)
        .join('');

      if (!actionLinks && !subtitle) {
        return '';
      }

      const bodyHtml = `
        ${subtitle ? `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.5;">${escapeHtml(String(subtitle))}</p>` : ''}
        ${actionLinks}
      `;

      return renderInfoPanel(escapeHtml(String(heading)), bodyHtml, theme);
    })
    .filter(Boolean)
    .join('');
};

export const OrderNotificationHtml = (order: any, store: any) => {
  const theme = resolveTheme(store);
  const orderUuid = order?.uuid || '';
  const displayOrderId = orderUuid || order?.documentId || order?.stripe_payment_id || 'Pending';
  const receiptUrl = buildReceiptUrl({
    storeSlug: store?.slug,
    storeDomain: store?.settings?.domain,
    orderUuid,
    sessionId: order?.extra?.stripe_session_id || order?.stripe_payment_id || null,
  });

  const items = Array.isArray(order?.details) ? order.details : [];
  const addr = order?.shipping_address;
  const addressLines = addr
    ? [
        addr.name,
        addr.street,
        addr.street_2,
        [addr.city, addr.state, addr.zipcode].filter(Boolean).join(', '),
        addr.country,
      ].filter(Boolean)
    : [];

  const content = `
    <p style="margin:0 0 14px 0;">Thank you for your purchase. Your receipt is ready and the seller has been notified.</p>
    ${renderInfoPanel('Order details', `
      <p style="margin:0 0 8px 0;"><strong>Order ID:</strong> ${escapeHtml(String(displayOrderId))}</p>
      ${order?.amount != null ? `<p style="margin:0 0 8px 0;"><strong>Total:</strong> ${escapeHtml(String(order.amount))} ${escapeHtml(String(order?.currency || 'USD'))}</p>` : ''}
      ${items.length > 0 ? `
        <p style="margin:14px 0 6px 0;"><strong>Items</strong></p>
        <ul style="margin:0 0 8px 0;padding-left:18px;">
          ${items.map((item: any) => `<li>${escapeHtml(item?.name || 'Item')}${item?.quantity ? ` × ${item.quantity}` : ''}</li>`).join('')}
        </ul>
      ` : ''}
      ${addressLines.length > 0 ? `
        <p style="margin:14px 0 6px 0;"><strong>Shipping to</strong></p>
        <p style="margin:0 0 8px 0;white-space:pre-wrap;font-size:14px;color:${theme.mutedTextColor};">${escapeHtml(addressLines.join('\n'))}</p>
      ` : ''}
      <p style="margin:0;">If any follow-up is needed, the seller will reach out directly.</p>
    `, theme)}
    ${renderButton('View receipt', receiptUrl, theme)}
    <p style="margin:16px 0 0 0;font-size:13px;line-height:1.7;color:${theme.mutedTextColor};">Keep this email for your records.</p>
  `;

  const title = 'Order confirmation';
  return emailLayout({ content, title, store, label: null });
};

function safeTimezone(tz: any): string | undefined {
  if (!tz || typeof tz !== 'string') {
    return undefined;
  }
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return undefined;
  }
}

function formatEventDate(value: any, timezone?: any): string {
  if (!value) {
    return 'To be announced';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  const tz = safeTimezone(timezone);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(tz ? { timeZone: tz } : {}),
  });
}

function formatEventTimeRange(start: any, end: any, timezone?: any): string {
  if (!start && !end) {
    return 'To be announced';
  }

  const tz = safeTimezone(timezone);

  const formatTime = (value: any) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return String(value || '');
    }

    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      ...(tz ? { timeZone: tz } : {}),
    });
  };

  const startLabel = formatTime(start);
  const endLabel = end ? formatTime(end) : '';
  const tzLabel = tz ? ` (${tz.replace(/_/g, '\u00a0')})` : '';
  return endLabel ? `${startLabel} - ${endLabel}${tzLabel}` : `${startLabel}${tzLabel}`;
}

export function maskEmail(value: any): string {
  const email = String(value || '').trim();
  const atIndex = email.indexOf('@');
  if (!email || atIndex <= 0) {
    return 'Hidden';
  }

  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  const visibleLocal = local.length <= 2 ? local.charAt(0) : local.slice(0, 2);
  return `${visibleLocal}${'*'.repeat(Math.max(3, local.length - visibleLocal.length))}@${domain}`;
}

/**
 * RSVP Notification Email Template
 */
export const RSVPNotificationHTml = ({ rsvp, event, store }: { rsvp: any; event: any; store?: any }) => {
  const theme = resolveTheme(store);
  const calendarUrl = event?.calendarUrl || event?.data?.object?.calendarUrl || '';
  const attendeeName = rsvp?.name || rsvp?.user?.displayName || rsvp?.email || 'friend';
  const eventName = event?.name || event?.title || 'Upcoming event';
  const eventTimezone = event?.timezone || null;
  const eventDate = formatEventDate(event?.startDate, eventTimezone);
  const eventTime = formatEventTimeRange(event?.startDate, event?.endDate, eventTimezone);
  const attendeeEmail = maskEmail(rsvp?.email);
  const storeDomain = String(store?.settings?.domain || 'https://markket.place').replace(/\/$/, '');
  const rsvpDocumentId = String(rsvp?.documentId || '').trim();
  const rsvpUrl = rsvpDocumentId
    ? `${storeDomain}/rsvp?id=${encodeURIComponent(rsvpDocumentId)}`
    : `${storeDomain}/rsvp`;

  const content = `
    <p style="margin:0 0 14px 0;">Your spot at <strong>${escapeHtml(eventName)}</strong> is confirmed, ${escapeHtml(attendeeName)}. Keep this email for check-in.</p>
    ${renderInfoPanel('Event details', `
      <p style="margin:0 0 8px 0;"><strong>Date:</strong> ${escapeHtml(eventDate)}</p>
      <p style="margin:0 0 8px 0;"><strong>Time:</strong> ${escapeHtml(eventTime)}</p>
      <p style="margin:0;"><strong>Registered as:</strong> ${escapeHtml(attendeeEmail)}</p>
    `, theme)}
    ${renderButton('View my RSVP', rsvpUrl, theme)}
    ${calendarUrl ? renderButton('Add to calendar', calendarUrl, theme, 'secondary') : ''}
  `;

  const title = 'RSVP confirmed';

  return emailLayout({ content, title, store, label: null });
};

/**
 * Event Reminder Email Template
 * Sent to each approved RSVP attendee ~24h before the event starts.
 */
export const EventReminderEmailHtml = ({ event, store, rsvp }: { event: any; store?: any; rsvp?: any }) => {
  const theme = resolveTheme(store);
  const attendeeName = rsvp?.name || rsvp?.email ? maskEmail(rsvp?.email) : 'friend';
  const eventName = event?.name || event?.title || 'Upcoming event';
  const eventTimezone = event?.timezone || null;
  const eventDate = formatEventDate(event?.startDate, eventTimezone);
  const eventTime = formatEventTimeRange(event?.startDate, event?.endDate, eventTimezone);
  const storeDomain = String(store?.settings?.domain || 'https://markket.place').replace(/\/$/, '');
  const eventSlug = event?.slug || event?.documentId || '';
  const eventUrl = eventSlug ? `${storeDomain}/events/${eventSlug}` : storeDomain;
  const rsvpDocumentId = String(rsvp?.documentId || '').trim();
  const rsvpUrl = rsvpDocumentId ? `${storeDomain}/rsvp?id=${encodeURIComponent(rsvpDocumentId)}` : null;

  const content = `
    <p style="margin:0 0 14px 0;">A reminder: <strong>${escapeHtml(eventName)}</strong> is happening tomorrow, ${escapeHtml(attendeeName)}.</p>
    ${renderInfoPanel('Event details', `
      <p style="margin:0 0 8px 0;"><strong>Date:</strong> ${escapeHtml(eventDate)}</p>
      <p style="margin:0 0 8px 0;"><strong>Time:</strong> ${escapeHtml(eventTime)}</p>
    `, theme)}
    ${rsvpUrl ? renderButton('View my RSVP', rsvpUrl, theme) : renderButton('View event details', eventUrl, theme, 'secondary')}
  `;

  const title = `Tomorrow: ${eventName}`;

  return emailLayout({ content, title, store });
};

/**
 * Notifies Store.user[].email about a purchase
 *
 * @param order, store
 * @returns
 */
export const OrderStoreNotificationEmailHTML = (order: {
  documentId: string,
  amount: number,
  uuid: string,
  currency: string,
  buyer?: { email: string },
  stripe_payment_id?: string,
  shipping_address?: {
    name?: string,
    email?: string,
    street?: string,
    street_2?: string,
    city?: string,
    state?: string,
    country?: string,
    zipcode?: string,
  },
  extra?: {
    stripe_session_id?: string,
  },
  details?: Array<{
    name?: string,
    quantity?: number
  }>
}, store: { title: string, documentId: string, slug: string }) => {
  console.log('notification:order:store', { order: order?.documentId });
  const theme = resolveTheme(store as Store);

  const formatAddress = (addr?: typeof order.shipping_address) => {
    if (!addr) return 'No shipping address provided';
    return [
      addr.name,
      addr.street,
      addr.street_2,
      [addr.city, addr.state, addr.zipcode].filter(Boolean).join(', '),
      addr.country
    ].filter(Boolean).join('\n');
  };

  const customer_email = order?.buyer?.email || order?.shipping_address?.email;
  const receiptUrl = buildReceiptUrl({
    storeSlug: store?.slug,
    storeDomain: (store as any)?.settings?.domain,
    orderUuid: order?.uuid,
    sessionId: order?.extra?.stripe_session_id || order?.stripe_payment_id || null,
  });
  const crmOrderUrl = `https://markket.place/tienda/${encodeURIComponent(store.slug)}/crm/orders/${encodeURIComponent(order.uuid)}`;

  const content = `
    <p style="margin:0 0 14px 0;">A new order just landed in <strong>${escapeHtml(store?.title || 'markket')}</strong>.</p>
    ${renderInfoPanel('Order snapshot', `
      <p style="margin:0 0 8px 0;"><strong>Amount:</strong> ${'$'}${escapeHtml(order?.amount)} ${escapeHtml(order?.currency || '')}</p>
      <p style="margin:0 0 8px 0;"><strong>Markket Order ID:</strong> ${escapeHtml(order?.documentId)}</p>
      ${customer_email ? `<p style="margin:0 0 8px 0;"><strong>Email:</strong> ${escapeHtml(customer_email)}</p>` : ''}

      ${order?.details && order.details.length > 0 ? `
        <p style="margin:14px 0 6px 0;"><strong>Items ordered:</strong></p>
        <ul style="margin:0;padding-left:18px;">
          ${order.details.map(item => `
            <li>${escapeHtml(item.name || 'Unnamed item')}${item.quantity ? ` × ${escapeHtml(item.quantity)}` : ''}</li>
          `).join('')}
        </ul>
      ` : ''}

      ${order?.shipping_address ? `
        <p style="margin:14px 0 6px 0;"><strong>Shipping address:</strong></p>
        <pre style="margin:0;white-space:pre-wrap;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;">${escapeHtml(formatAddress(order.shipping_address))}</pre>
      ` : ''}
    `, theme)}
    ${renderButton('View receipt', receiptUrl, theme)}
    ${renderButton('View order in CRM', crmOrderUrl, theme, 'secondary')}
    <p style="margin:14px 0 0 0;font-size:13px;line-height:1.7;color:${theme.mutedTextColor};">Order ID: ${escapeHtml(order?.uuid || 'N/A')}</p>
  `;

  const title = 'New order notification';

  return emailLayout({ content, title, store: store as Store, label: null });
};
