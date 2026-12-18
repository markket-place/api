const SENDGRID_FROM_EMAIL = process.env.SENDGRID_FROM_EMAIL || process.env.SMTP_FROM_EMAIL || 'noreply@markket.place';
const SENDGRID_REPLY_TO_EMAIL = process.env.SENDGRID_REPLY_TO_EMAIL || process.env.SMTP_REPLY_TO_EMAIL || 'support@markket.place';
import { OrderNotificationHtml, RSVPNotificationHTml, OrderStoreNotificationEmailHTML } from './email.template';
import fs from 'node:fs/promises';
import path from 'node:path';

const MAX_SINGLE_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_TOTAL_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15 MB

interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType?: string;
}

function resolveLocalUploadPath(mediaUrl: string): string | null {
  if (!mediaUrl.startsWith('/uploads/')) return null;
  const relative = mediaUrl.replace(/^\/+/, '');
  return path.join(process.cwd(), 'public', relative);
}

async function fetchMediaBuffer(mediaUrl: string): Promise<Buffer | null> {
  const localPath = resolveLocalUploadPath(mediaUrl);
  if (localPath) {
    try {
      return await fs.readFile(localPath);
    } catch {
      return null;
    }
  }

  if (/^https?:\/\//i.test(mediaUrl)) {
    try {
      const res = await fetch(mediaUrl);
      if (!res.ok) return null;
      const arrBuf = await res.arrayBuffer();
      return Buffer.from(arrBuf);
    } catch {
      return null;
    }
  }

  return null;
}

export async function buildOrderMediaAttachments(
  order: any
): Promise<{ attachments: EmailAttachment[]; skippedLargeCount: number }> {
  const extensions = Array.isArray(order?.extensions) ? order.extensions : [];
  const attachments: EmailAttachment[] = [];
  let totalBytes = 0;
  let skippedLargeCount = 0;

  for (const ext of extensions) {
    if (ext?.config?.is_active === false) continue;
    const mediaList = Array.isArray(ext?.config?.media) ? ext.config.media : [];

    for (const m of mediaList) {
      if (!m?.url || typeof m.url !== 'string') continue;

      const buf = await fetchMediaBuffer(m.url);
      if (!buf || buf.byteLength === 0) continue;

      if (
        buf.byteLength > MAX_SINGLE_ATTACHMENT_BYTES ||
        totalBytes + buf.byteLength > MAX_TOTAL_ATTACHMENT_BYTES
      ) {
        skippedLargeCount += 1;
        continue;
      }

      totalBytes += buf.byteLength;
      const fallbackName = path.basename(m.url.split('?')[0]) || 'attachment';
      const filename = (m.name || m.alternativeText || fallbackName).toString();

      attachments.push({
        filename,
        content: buf,
        contentType: typeof m.mime === 'string' && m.mime ? m.mime : undefined,
      });
    }
  }

  return { attachments, skippedLargeCount };
}

function getMailDomain(): string {
  return process.env.MARKKET_EMAIL_DOMAIN
    || process.env.MAIL_DOMAIN
    || process.env.EMAIL_DOMAIN
    || SENDGRID_REPLY_TO_EMAIL.split('@')[1]
    || 'markket.place';
}

function getStoreMailbox(store: any): string | null {
  const slug = String(store?.slug || '').trim();
  if (!slug) {
    return null;
  }

  const domain = String(getMailDomain() || '').trim();
  if (!domain) {
    return null;
  }

  return `${slug}@${domain}`;
}

function getOptionalCcRecipients(): string[] | undefined {
  return SENDGRID_REPLY_TO_EMAIL ? [SENDGRID_REPLY_TO_EMAIL] : undefined;
}


export const sendRSVPNotification = async ({ strapi, rsvp, event, store: storeOverride = null }) => {
  console.info('notification::rsvp:created', {
    rsvp: !!rsvp,
    event: !!event,
    strapi: !!strapi,
    from: !!SENDGRID_FROM_EMAIL,
    reply_to: !!SENDGRID_REPLY_TO_EMAIL,
  });

  if (!SENDGRID_FROM_EMAIL) {
    return;
  }

  const customerEmail = rsvp?.email;
  if (!customerEmail) {
    return;
  }

  const store = storeOverride || (Array.isArray(event?.stores) ? event.stores[0] : null);

  return await strapi.plugin('email').service('email').send({
    to: customerEmail,
    from: SENDGRID_FROM_EMAIL, //e.g. single sender verification in SendGrid
    replyTo: SENDGRID_REPLY_TO_EMAIL,
    subject: 'Markkët: RSVP Confirmation',
    text: 'RSVP confirmation!',
    html: RSVPNotificationHTml({ rsvp, event, store }),
  });
};

type notifyStoreOfPurchaseProps = {
  strapi: any,
  order: {
    id?: string,
    uuid: string,
    documentId: string,
    amount: number,
    currency: string,
    buyer?: {
      email: string,
    },
    shipping_address?: {
      address_line1?: string,
      address_line2?: string,
      city?: string,
      state?: string,
      postal_code?: string,
      country?: string,
    },
    details?: {
      name?: string,
      quantity?: number,
      price?: number,
    }[],
  },
  emails: string[],
  store: {
    title: string,
    documentId: string,
    slug: string,
  }
}

export const notifyStoreOfPurchase = async ({ strapi, order, emails, store }: notifyStoreOfPurchaseProps) => {
  console.info('notification::store:purchase', {
    order: order?.documentId || order?.id,
    strapi: !!strapi,
    from: !!SENDGRID_FROM_EMAIL,
    reply_to: !!SENDGRID_REPLY_TO_EMAIL,
    emails: emails?.length,
  });

  if (!SENDGRID_FROM_EMAIL) {
    console.warn('missing.sendgrid.config');
    return;
  }

  const recipients = (emails || []).filter(
    (email, idx, arr) => Boolean(email) && arr.indexOf(email) === idx
  );
  const optionalCc = getOptionalCcRecipients()?.filter(
    (cc) => !recipients.some((email) => email.toLowerCase() === cc.toLowerCase())
  );

  return await strapi.plugin('email').service('email').send({
    to: recipients,
    from: SENDGRID_FROM_EMAIL,
    ...(optionalCc?.length ? { cc: optionalCc } : {}),
    replyTo: SENDGRID_REPLY_TO_EMAIL,
    subject: `${store.title || 'Markkët'}: Order Notification`,
    text: 'New order in your store! - log in to view details',
    html: OrderStoreNotificationEmailHTML(order, store),
  });
};

export const sendOrderNotification = async ({
  strapi,
  order,
  store,
}: {
    strapi: any;
  order: {
    documentId: string;
    uuid?: string;
    amount: number;
    currency: string;
    extensions?: Array<{
      key?: string;
      config?: {
        is_active?: boolean;
        media?: Array<{
          url?: string | null;
          name?: string | null;
          alternativeText?: string | null;
          mime?: string | null;
        }>;
      };
    }>;
    buyer?: {
      email: string;
    };
    shipping_address?: {
      address_line1?: string;
      address_line2?: string;
      city?: string;
      state?: string;
      email?: string;
      postal_code?: string;
      country?: string;
    };
    details?: Array<{
      name?: string;
      quantity?: number;
      price?: number;
    }>;
    store?: any;
  };
  store: {
    title: string;
    documentId: string;
    slug?: string;
  };
}) => {
  const storeMailbox = getStoreMailbox(store);
  const replyToEmail = storeMailbox || SENDGRID_REPLY_TO_EMAIL;

  console.info('notification::stripe:checkout.session.completed', {
    order: order?.documentId,
    strapi: !!strapi,
    from: !!SENDGRID_FROM_EMAIL,
    reply_to: !!replyToEmail,
  });

  if (!SENDGRID_FROM_EMAIL) {
    console.warn('notification:missing:platform_email');
    return;
  }

  const customer_email = order?.shipping_address?.email || order?.buyer?.email;

  if (!customer_email) {
    console.warn(`notification:missing:customer_email:order:${order?.documentId}`);
    return;
  }

  const html = OrderNotificationHtml(order, store);
  const { attachments } = await buildOrderMediaAttachments(order);
  const emailService = strapi.plugin('email').service('email');

  // 1. Customer copy: includes media attachments
  console.log(`notification:purchase:attachments?:${attachments.length}`);

  const customerResult = await emailService.send({
    to: customer_email,
    from: SENDGRID_FROM_EMAIL,
    replyTo: replyToEmail,
    subject: `${store?.title || 'Markkët'}: Order Confirmation`,
    text: 'Thank you for your order!',
    html,
    ...(attachments.length > 0 ? { attachments } : {}),
  });
  //   attachments: [
  //   {
  //     filename: 'invoice.pdf',
  //     content: pdfBuffer, // Supports Buffer, Stream, local path, or URL
  //     contentType: 'application/pdf',
  //   },
  // ],


  return customerResult;
};
