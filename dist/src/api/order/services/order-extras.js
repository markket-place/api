"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getOrderInboxService = getOrderInboxService;
exports.sendOrderInboxMessageService = sendOrderInboxMessageService;
exports.sendOrderInboxReplyService = sendOrderInboxReplyService;
exports.notifyBuyerOfOrderChangeService = notifyBuyerOfOrderChangeService;
exports.getOrderShipmentService = getOrderShipmentService;
exports.saveOrderShipmentService = saveOrderShipmentService;
const node_crypto_1 = __importDefault(require("node:crypto"));
const api_auth_1 = require("../../../services/api-auth");
const helpers_1 = require("../../tienda/helpers");
const receipt_url_1 = require("../../../services/receipt-url");
const transactional_email_1 = require("../../../services/transactional-email");
const email_template_1 = require("../../markket/services/notification/email.template");
const sendgrid_inbox_1 = require("../../inbox/services/sendgrid-inbox");
const ORDER_UID = 'api::order.order';
const INBOX_UID = 'api::inbox.inbox';
const SHIPMENT_UID = 'api::shipment.shipment';
const SHIPMENT_FIELDS = [
    'carrier',
    'trackingCode',
    'trackingLink',
    'shipment_status',
    'shippedDate',
    'estimatedDeliveryDate',
    'shippingCost',
];
async function findOrderByUuid(uuid) {
    const orders = await strapi.documents(ORDER_UID).findMany({
        filters: { uuid: { $eq: uuid } },
        populate: ['store', 'store.settings', 'store.owner', 'store.users', 'shipping_address', 'buyer', 'shipments'],
        limit: 1,
    });
    return orders?.[0] || null;
}
function getBuyerEmail(order) {
    return (0, transactional_email_1.normalizeEmail)(order?.shipping_address?.email || order?.buyer?.email);
}
function getStoreMailbox(store) {
    return `${String(store?.slug || '').trim() || 'store'}@${(0, transactional_email_1.getMailDomain)()}`;
}
function getOrderThreadKey(order) {
    return `order::${order.documentId}`;
}
function getReceiptUrl(order) {
    return (0, receipt_url_1.buildReceiptUrl)({
        storeSlug: order.store?.slug,
        storeDomain: order.store?.settings?.domain,
        orderUuid: order.uuid,
        sessionId: order.extra?.stripe_session_id || null,
    });
}
function getLatestShipment(order) {
    const shipments = Array.isArray(order?.shipments) ? order.shipments : [];
    return shipments
        .slice()
        .sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime())[0] || null;
}
function serializeAttachments(row) {
    if (!Array.isArray(row?.attachments))
        return [];
    return row.attachments.map((file) => ({
        id: file.id,
        name: file.name,
        url: file.url,
        mime: file.mime,
        alternativeText: file.alternativeText || null,
    }));
}
function serializeMessage(row) {
    return {
        id: row.documentId,
        subject: row.name,
        message: row.message,
        direction: row.direction || 'incoming',
        email: row.email,
        fromAddress: row.fromAddress || null,
        toAddress: row.toAddress || null,
        message_status: row.message_status || 'new',
        attachments: serializeAttachments(row),
        createdAt: row.createdAt,
    };
}
function serializeShipment(shipment) {
    if (!shipment)
        return null;
    return {
        id: shipment.documentId,
        carrier: shipment.carrier || null,
        tracking_code: shipment.trackingCode || null,
        tracking_link: shipment.trackingLink || null,
        status: shipment.shipment_status || null,
        shipped_date: shipment.shippedDate || null,
        estimated_delivery_date: shipment.estimatedDeliveryDate || null,
        shipping_cost: shipment.shippingCost != null ? Number(shipment.shippingCost) : null,
        updated_at: shipment.updatedAt || null,
    };
}
function receiptFooterHtml(order) {
    return `
    <p style="margin:0 0 6px 0;font-size:13px;color:#5C616A;">Order ${(0, transactional_email_1.escapeHtmlText)(order.uuid)}</p>
    <p style="margin:0 0 6px 0;"><a href="${getReceiptUrl(order)}" style="color:#2547D0;font-weight:bold;">View your receipt and reply</a></p>
  `;
}
function shipmentDetailsHtml(shipment) {
    if (!shipment)
        return '';
    const lines = [];
    const row = (label, value) => `<p style="margin:0 0 8px 0;"><strong>${label}:</strong> ${(0, transactional_email_1.escapeHtmlText)(value)}</p>`;
    if (shipment.shipment_status)
        lines.push(row('Shipping', (0, transactional_email_1.humanizeEnum)(shipment.shipment_status)));
    if (shipment.carrier)
        lines.push(row('Carrier', shipment.carrier));
    if (shipment.trackingCode)
        lines.push(row('Tracking', shipment.trackingCode));
    if (shipment.trackingLink) {
        lines.push(`<p style="margin:0 0 8px 0;"><a href="${(0, transactional_email_1.escapeHtmlText)(shipment.trackingLink)}" style="color:#2547D0;font-weight:bold;">Track package</a></p>`);
    }
    if (shipment.estimatedDeliveryDate)
        lines.push(row('Estimated delivery', shipment.estimatedDeliveryDate));
    return lines.join('');
}
async function createOrderInboxRecord(params) {
    const { order, buyerEmail, subject, message, attachmentFiles = [], source, messageStatus = 'sent' } = params;
    const store = order.store || {};
    const storeMailbox = getStoreMailbox(store);
    const threadKey = getOrderThreadKey(order);
    const now = new Date().toISOString();
    const record = await strapi.documents(INBOX_UID).create({
        data: {
            name: subject,
            message,
            email: buyerEmail,
            store: store.documentId ? { connect: [{ documentId: store.documentId }] } : undefined,
            order: { connect: [{ documentId: order.documentId }] },
            attachments: attachmentFiles.length > 0 ? { connect: attachmentFiles.map((file) => ({ id: file.id })) } : undefined,
            direction: 'outgoing',
            threadKey,
            routingKey: store.slug || null,
            fromAddress: storeMailbox,
            toAddress: buyerEmail,
            metadata: {
                source,
                threadKey,
                routingKey: store.slug || null,
                subject,
                rawTo: buyerEmail,
                rawFrom: storeMailbox,
                receivedAt: now,
                sentAt: now,
                envelopeFrom: storeMailbox,
                envelopeTo: buyerEmail,
            },
            message_status: messageStatus,
        },
    });
    if (messageStatus !== 'draft' && record?.documentId) {
        await strapi.documents(INBOX_UID).publish({ documentId: record.documentId });
    }
    return record;
}
async function getOrderInboxService(uuid) {
    const order = await findOrderByUuid(uuid);
    if (!order)
        return { status: 'not_found' };
    const rows = await strapi.documents(INBOX_UID).findMany({
        filters: { order: { documentId: order.documentId } },
        populate: ['attachments'],
        sort: { createdAt: 'asc' },
        limit: 200,
    });
    const visible = rows.filter((row) => row.message_status !== 'draft');
    return {
        status: 'success',
        data: {
            order_id: order.uuid,
            order_document_id: order.documentId,
            thread_key: getOrderThreadKey(order),
            messages: visible.map(serializeMessage),
        },
    };
}
async function sendOrderInboxMessageService(params) {
    const { uuid, userId, body } = params;
    const order = await findOrderByUuid(uuid);
    if (!order)
        return { status: 'not_found' };
    const access = await (0, api_auth_1.checkStoreAccess)(strapi, userId, order.store?.documentId);
    if (!access?.hasAccess)
        return { status: 'forbidden' };
    const message = String(body?.message || body?.text || '').trim();
    if (!message)
        return { status: 'bad_request', error: 'message is required' };
    if (message.length > 5000)
        return { status: 'bad_request', error: 'message is too long' };
    const buyerEmail = getBuyerEmail(order);
    if (!buyerEmail)
        return { status: 'bad_request', error: 'Order has no buyer email' };
    const isDraft = body?.draft === true;
    const attachmentIds = (0, sendgrid_inbox_1.parseAttachmentIds)(body);
    const { files: attachmentFiles, attachments: emailAttachments } = attachmentIds.length
        ? await (0, sendgrid_inbox_1.resolveAttachmentMedia)(strapi, attachmentIds)
        : { files: [], attachments: [] };
    const subject = `Order ${String(order.uuid).slice(0, 8)} update`;
    const record = await createOrderInboxRecord({
        order,
        buyerEmail,
        subject,
        message,
        attachmentFiles,
        source: 'order-inbox',
        messageStatus: isDraft ? 'draft' : 'sent',
    });
    if (!isDraft) {
        const html = (0, email_template_1.emailLayout)({
            title: subject,
            label: null,
            store: order.store,
            content: `
        <p style="margin:0 0 14px 0;">A message from ${(0, transactional_email_1.escapeHtmlText)(order.store?.title || 'the store')} about your order:</p>
        <p style="margin:0 0 14px 0;white-space:pre-wrap;">${(0, transactional_email_1.escapeHtmlText)(message)}</p>
        ${receiptFooterHtml(order)}
      `,
        });
        await (0, transactional_email_1.sendTransactionalEmail)(strapi, {
            to: buyerEmail,
            replyTo: getStoreMailbox(order.store),
            subject: `${order.store?.title || 'Markkët'}: ${subject}`,
            text: message,
            html,
            attachments: emailAttachments,
        }, 'order-inbox buyer notification');
    }
    return {
        status: 'success',
        data: {
            message: serializeMessage(record),
            sent: !isDraft,
        },
    };
}
/**
 * Guest/buyer reply on an order thread, keyed by the order uuid.
 * The uuid is the capability (same model as GET /orders/:uuid): no account required.
 */
async function sendOrderInboxReplyService(params) {
    const { uuid, body } = params;
    // Public endpoint keyed by uuid: throttle per order to limit abuse.
    const limit = (0, helpers_1.checkRateLimit)(`order-inbox-reply:${uuid}`, 10);
    if (!limit.allowed) {
        return { status: 'rate_limited', error: 'Too many messages, try again shortly' };
    }
    const order = await findOrderByUuid(uuid);
    if (!order)
        return { status: 'not_found' };
    const message = String(body?.message || body?.text || '').trim();
    if (!message)
        return { status: 'bad_request', error: 'message is required' };
    if (message.length > 5000)
        return { status: 'bad_request', error: 'message is too long' };
    const buyerEmail = getBuyerEmail(order);
    if (!buyerEmail)
        return { status: 'bad_request', error: 'Order has no buyer email' };
    const store = order.store || {};
    const storeMailbox = getStoreMailbox(store);
    const subject = `Re: Order ${String(order.uuid).slice(0, 8)}`;
    const threadKey = getOrderThreadKey(order);
    const now = new Date().toISOString();
    // Public replies do not attach arbitrary uploads: uploads are not owned by the order.
    const record = await strapi.documents(INBOX_UID).create({
        data: {
            name: subject,
            message,
            email: buyerEmail,
            store: store.documentId ? { connect: [{ documentId: store.documentId }] } : undefined,
            order: { connect: [{ documentId: order.documentId }] },
            direction: 'incoming',
            threadKey,
            routingKey: store.slug || null,
            fromAddress: buyerEmail,
            toAddress: storeMailbox,
            metadata: {
                source: 'order-inbox-buyer',
                threadKey,
                routingKey: store.slug || null,
                subject,
                rawTo: storeMailbox,
                rawFrom: buyerEmail,
                receivedAt: now,
                sentAt: now,
                envelopeFrom: buyerEmail,
                envelopeTo: storeMailbox,
            },
            message_status: 'new',
        },
    });
    if (record?.documentId) {
        await strapi.documents(INBOX_UID).publish({ documentId: record.documentId });
    }
    // Notify the store side (owner + store settings addresses).
    // TODO(v0.13+): forward the buyer reply as a replyable email thread (iPhone client)
    // and/or WhatsApp bot message so the owner can answer without opening the inbox.
    const recipients = await getStoreNotificationEmails(store);
    if (recipients.length > 0) {
        const html = (0, email_template_1.emailLayout)({
            title: subject,
            label: null,
            store,
            content: `
        <p style="margin:0 0 14px 0;">New message from <strong>${(0, transactional_email_1.escapeHtmlText)(buyerEmail)}</strong> on their order:</p>
        <p style="margin:0 0 14px 0;white-space:pre-wrap;">${(0, transactional_email_1.escapeHtmlText)(message)}</p>
        ${receiptFooterHtml(order)}
      `,
        });
        await (0, transactional_email_1.sendTransactionalEmail)(strapi, {
            to: recipients,
            replyTo: buyerEmail,
            subject: `${store.title || 'Markkët'}: ${subject}`,
            text: message,
            html,
        }, 'order-inbox buyer reply notification');
    }
    return {
        status: 'success',
        data: {
            message: serializeMessage(record),
            sent: true,
        },
    };
}
async function getStoreNotificationEmails(store) {
    const emails = new Set();
    try {
        if (store?.owner?.documentId || store?.owner?.id) {
            const owner = await strapi.documents('plugin::users-permissions.user').findMany({
                filters: {
                    $or: [
                        ...(store.owner.documentId ? [{ documentId: { $eq: store.owner.documentId } }] : []),
                        ...(store.owner.id ? [{ id: { $eq: Number(store.owner.id) } }] : []),
                    ],
                },
                fields: ['email'],
                limit: 1,
            });
            const ownerEmail = (0, transactional_email_1.normalizeEmail)(owner?.[0]?.email);
            if (ownerEmail)
                emails.add(ownerEmail);
        }
    }
    catch {
        // non-fatal
    }
    const storeUsers = Array.isArray(store?.users) ? store.users : [];
    for (const user of storeUsers) {
        const email = (0, transactional_email_1.normalizeEmail)(user?.email);
        if (email)
            emails.add(email);
    }
    const supportEmail = (0, transactional_email_1.normalizeEmail)(store?.settings?.support_email);
    if (supportEmail)
        emails.add(supportEmail);
    const replyToEmail = (0, transactional_email_1.normalizeEmail)(store?.settings?.reply_to_email);
    if (replyToEmail)
        emails.add(replyToEmail);
    return Array.from(emails);
}
/**
 * Standalone "notify buyer of order change" action.
 * The seller triggers it explicitly (separate from saving shipment/status).
 */
async function notifyBuyerOfOrderChangeService(params) {
    const { uuid, userId, body } = params;
    const order = await findOrderByUuid(uuid);
    if (!order)
        return { status: 'not_found' };
    const access = await (0, api_auth_1.checkStoreAccess)(strapi, userId, order.store?.documentId);
    if (!access?.hasAccess)
        return { status: 'forbidden' };
    const source = body && typeof body.data === 'object' && body.data !== null ? body.data : body || {};
    const customMessage = String(source.message || '').trim().slice(0, 5000);
    const includeShipment = source.include_shipment !== false;
    const buyerEmail = getBuyerEmail(order);
    if (!buyerEmail)
        return { status: 'bad_request', error: 'Order has no buyer email' };
    const nextStatus = String(order.order_status || '');
    const statusChanged = Boolean(nextStatus && nextStatus !== String(source.previous_status || '').trim());
    const notified = getNotifiedStatuses(order);
    if (!statusChanged && !customMessage) {
        return { status: 'bad_request', error: 'Provide a message or a status change to notify about' };
    }
    if (statusChanged && notified.includes(nextStatus) && !customMessage) {
        return { status: 'success', data: { sent: false, reason: 'already_notified' } };
    }
    const store = order.store || {};
    const title = statusChanged ? (0, transactional_email_1.humanizeEnum)(nextStatus) : 'Order update';
    const subject = `${title} for order ${String(order.uuid).slice(0, 8)}`;
    const shipment = includeShipment ? getLatestShipment(order) : null;
    const html = (0, email_template_1.emailLayout)({
        title,
        label: null,
        store,
        content: `
      <p style="margin:0 0 14px 0;">Your order from ${(0, transactional_email_1.escapeHtmlText)(store.title || 'the store')} has an update.</p>
      ${customMessage ? `<p style="margin:0 0 14px 0;white-space:pre-wrap;">${(0, transactional_email_1.escapeHtmlText)(customMessage)}</p>` : ''}
      ${statusChanged ? `<p style="margin:0 0 8px 0;"><strong>Status:</strong> ${(0, transactional_email_1.escapeHtmlText)((0, transactional_email_1.humanizeEnum)(nextStatus))}</p>` : ''}
      ${shipmentDetailsHtml(shipment)}
      ${receiptFooterHtml(order)}
    `,
    });
    const sent = await (0, transactional_email_1.sendTransactionalEmail)(strapi, {
        to: buyerEmail,
        replyTo: getStoreMailbox(store),
        subject: `${store.title || 'Markkët'}: ${subject}`,
        text: customMessage || `${title}.`,
        html,
    }, 'order notify buyer');
    if (!sent) {
        return { status: 'error', error: 'Failed to send buyer notification' };
    }
    try {
        await createOrderInboxRecord({
            order,
            buyerEmail,
            subject,
            message: customMessage || title,
            source: 'order-notify',
        });
    }
    catch (error) {
        strapi.log.warn('[order-notify] inbox mirror failed (non-fatal)', { error: error?.message });
    }
    if (statusChanged && nextStatus && !notified.includes(nextStatus)) {
        await updateNotifiedStatuses(order, [...notified, nextStatus]);
    }
    return {
        status: 'success',
        data: {
            order_id: order.uuid,
            sent: true,
            status: nextStatus || null,
            status_changed: statusChanged,
        },
    };
}
function getNotifiedStatuses(order) {
    const extra = order.extra && typeof order.extra === 'object' ? order.extra : {};
    return Array.isArray(extra.buyer_notified_statuses) ? extra.buyer_notified_statuses : [];
}
async function updateNotifiedStatuses(order, statuses) {
    const extra = order.extra && typeof order.extra === 'object' ? order.extra : {};
    try {
        await strapi.documents(ORDER_UID).update({
            documentId: order.documentId,
            data: {
                extra: {
                    ...extra,
                    buyer_notified_statuses: Array.from(new Set(statuses)),
                },
            },
        });
    }
    catch (error) {
        strapi.log.warn('[order] notified status marker update failed (non-fatal)', { error: error?.message });
    }
}
async function getOrderShipmentService(uuid) {
    const order = await findOrderByUuid(uuid);
    if (!order)
        return { status: 'not_found' };
    return {
        status: 'success',
        data: {
            order_id: order.uuid,
            order_status: order.order_status || null,
            shipment: serializeShipment(getLatestShipment(order)),
        },
    };
}
async function saveOrderShipmentService(params) {
    const { uuid, userId, body } = params;
    const order = await findOrderByUuid(uuid);
    if (!order)
        return { status: 'not_found' };
    const access = await (0, api_auth_1.checkStoreAccess)(strapi, userId, order.store?.documentId);
    if (!access?.hasAccess)
        return { status: 'forbidden' };
    const source = body && typeof body.data === 'object' && body.data !== null ? body.data : body || {};
    const allowed = {};
    for (const key of SHIPMENT_FIELDS) {
        if (source[key] !== undefined)
            allowed[key] = source[key];
    }
    if (allowed.trackingLink && !/^https?:\/\//i.test(String(allowed.trackingLink))) {
        return { status: 'bad_request', error: 'trackingLink must be an http(s) URL' };
    }
    if (allowed.shippingCost !== undefined && Number.isNaN(Number(allowed.shippingCost))) {
        return { status: 'bad_request', error: 'shippingCost must be a number' };
    }
    const existing = getLatestShipment(order);
    const fulfilledBy = { connect: [{ id: Number(userId) }] };
    const shipment = existing
        ? await strapi.documents(SHIPMENT_UID).update({
            documentId: existing.documentId,
            data: { ...allowed, fulfilled_by: fulfilledBy },
        })
        : await strapi.documents(SHIPMENT_UID).create({
            data: {
                ...allowed,
                uuid: node_crypto_1.default.randomUUID(),
                order: { connect: [{ documentId: order.documentId }] },
                store: order.store?.documentId ? { connect: [{ documentId: order.store.documentId }] } : undefined,
                buyer: order.buyer?.id ? { connect: [{ id: order.buyer.id }] } : undefined,
                fulfilled_by: fulfilledBy,
            },
        });
    if (source.mark_order_shipped === true && order.order_status === 'paid') {
        await strapi.documents(ORDER_UID).update({
            documentId: order.documentId,
            data: { order_status: 'shipped' },
        });
    }
    return {
        status: 'success',
        data: {
            order_id: order.uuid,
            shipment: serializeShipment(shipment),
        },
    };
}
