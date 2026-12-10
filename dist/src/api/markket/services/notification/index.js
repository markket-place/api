"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendOrderNotification = exports.notifyStoreOfPurchase = exports.sendRSVPNotification = void 0;
exports.buildOrderMediaAttachments = buildOrderMediaAttachments;
const SENDGRID_FROM_EMAIL = process.env.SENDGRID_FROM_EMAIL || '';
const SENDGRID_REPLY_TO_EMAIL = process.env.SENDGRID_REPLY_TO_EMAIL || '';
const email_template_1 = require("./email.template");
const promises_1 = __importDefault(require("node:fs/promises"));
const node_path_1 = __importDefault(require("node:path"));
const MAX_SINGLE_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_TOTAL_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15 MB
function resolveLocalUploadPath(mediaUrl) {
    if (!mediaUrl.startsWith('/uploads/'))
        return null;
    const relative = mediaUrl.replace(/^\/+/, '');
    return node_path_1.default.join(process.cwd(), 'public', relative);
}
async function fetchMediaBuffer(mediaUrl) {
    const localPath = resolveLocalUploadPath(mediaUrl);
    if (localPath) {
        try {
            return await promises_1.default.readFile(localPath);
        }
        catch {
            return null;
        }
    }
    if (/^https?:\/\//i.test(mediaUrl)) {
        try {
            const res = await fetch(mediaUrl);
            if (!res.ok)
                return null;
            const arrBuf = await res.arrayBuffer();
            return Buffer.from(arrBuf);
        }
        catch {
            return null;
        }
    }
    return null;
}
async function buildOrderMediaAttachments(order) {
    const extensions = Array.isArray(order?.extensions) ? order.extensions : [];
    const attachments = [];
    let totalBytes = 0;
    let skippedLargeCount = 0;
    for (const ext of extensions) {
        if (ext?.config?.is_active === false)
            continue;
        const mediaList = Array.isArray(ext?.config?.media) ? ext.config.media : [];
        for (const m of mediaList) {
            if (!m?.url || typeof m.url !== 'string')
                continue;
            const buf = await fetchMediaBuffer(m.url);
            if (!buf || buf.byteLength === 0)
                continue;
            if (buf.byteLength > MAX_SINGLE_ATTACHMENT_BYTES ||
                totalBytes + buf.byteLength > MAX_TOTAL_ATTACHMENT_BYTES) {
                skippedLargeCount += 1;
                continue;
            }
            totalBytes += buf.byteLength;
            const fallbackName = node_path_1.default.basename(m.url.split('?')[0]) || 'attachment';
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
function getMailDomain() {
    return process.env.MARKKET_EMAIL_DOMAIN
        || process.env.MAIL_DOMAIN
        || process.env.EMAIL_DOMAIN
        || SENDGRID_REPLY_TO_EMAIL.split('@')[1]
        || 'markket.place';
}
function getStoreMailbox(store) {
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
function getOptionalCcRecipients() {
    return SENDGRID_REPLY_TO_EMAIL ? [SENDGRID_REPLY_TO_EMAIL] : undefined;
}
const sendRSVPNotification = async ({ strapi, rsvp, event, store: storeOverride = null }) => {
    console.info('notification::rsvp:created', {
        rsvp: !!rsvp,
        event: !!event,
        strapi: !!strapi,
        from: !!SENDGRID_FROM_EMAIL,
        reply_to: !!SENDGRID_REPLY_TO_EMAIL,
    });
    if (!SENDGRID_FROM_EMAIL || !SENDGRID_REPLY_TO_EMAIL) {
        return;
    }
    const customerEmail = rsvp?.email;
    if (!customerEmail) {
        return;
    }
    const store = storeOverride || (Array.isArray(event?.stores) ? event.stores[0] : null);
    return await strapi.plugins['email'].services.email.send({
        to: customerEmail,
        from: SENDGRID_FROM_EMAIL, //e.g. single sender verification in SendGrid
        cc: SENDGRID_REPLY_TO_EMAIL,
        replyTo: SENDGRID_REPLY_TO_EMAIL,
        subject: 'Markkët: RSVP Confirmation',
        text: 'RSVP confirmation!',
        html: (0, email_template_1.RSVPNotificationHTml)({ rsvp, event, store }),
    });
};
exports.sendRSVPNotification = sendRSVPNotification;
const notifyStoreOfPurchase = async ({ strapi, order, emails, store }) => {
    console.info('notification::store:purchase', {
        order: order?.documentId || order?.id,
        strapi: !!strapi,
        from: !!SENDGRID_FROM_EMAIL,
        reply_to: !!SENDGRID_REPLY_TO_EMAIL,
        emails: emails?.length,
    });
    if (!SENDGRID_FROM_EMAIL || !SENDGRID_REPLY_TO_EMAIL) {
        console.warn('missing.sendgrid.config');
        return;
    }
    const optionalCc = getOptionalCcRecipients();
    return await strapi.plugins['email'].services.email.send({
        to: emails,
        from: SENDGRID_FROM_EMAIL,
        cc: optionalCc,
        replyTo: SENDGRID_REPLY_TO_EMAIL,
        subject: `${store.title || 'Markkët'}: Order Notification`,
        text: 'New order in your store! - log in to view details',
        html: (0, email_template_1.OrderStoreNotificationEmailHTML)(order, store),
    });
};
exports.notifyStoreOfPurchase = notifyStoreOfPurchase;
const sendOrderNotification = async ({ strapi, order, store, }) => {
    const storeMailbox = getStoreMailbox(store);
    const replyToEmail = storeMailbox || SENDGRID_REPLY_TO_EMAIL;
    const optionalCc = getOptionalCcRecipients();
    console.info('notification::stripe:checkout.session.completed', {
        order: order?.documentId,
        strapi: !!strapi,
        from: !!SENDGRID_FROM_EMAIL,
        reply_to: !!replyToEmail,
    });
    if (!SENDGRID_FROM_EMAIL || !replyToEmail) {
        console.warn('notification:missing:platform_email');
        return;
    }
    const customer_email = order?.shipping_address?.email || order?.buyer?.email;
    if (!customer_email) {
        console.warn(`notification:missing:customer_email:order:${order?.documentId}`);
        return;
    }
    const html = (0, email_template_1.OrderNotificationHtml)(order, { slug: store.slug });
    const { attachments } = await buildOrderMediaAttachments(order);
    const emailService = strapi.plugins['email'].services.email;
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
    // 2. Store / internal copy: no attachments
    const internalRecipients = [
        ...(storeMailbox ? [storeMailbox] : []),
        ...(Array.isArray(optionalCc) ? optionalCc : optionalCc ? [optionalCc] : []),
    ].filter((addr, idx, arr) => Boolean(addr) && addr !== customer_email && arr.indexOf(addr) === idx);
    if (internalRecipients.length > 0) {
        await emailService.send({
            to: internalRecipients,
            from: SENDGRID_FROM_EMAIL,
            replyTo: customer_email,
            subject: `${store?.title || 'Markkët'}: New Order #${order?.uuid || order?.documentId}`,
            text: `New order received for ${store?.title || 'Markkët'}.`,
            html,
        });
    }
    return customerResult;
};
exports.sendOrderNotification = sendOrderNotification;
