"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerMiddleware = registerMiddleware;
/**
 * Order side effects.
 *
 * Runs after an order is written and does the work that must happen exactly
 * once per paid order:
 * - open the store's inbox thread for the purchase
 * - apply inventory effects (decrement tracked stock, count `amount_sold`)
 *
 * This middleware is the only trigger that catches admin edits, which never
 * fire a Stripe webhook. The webhook calls the same services directly, and both
 * paths are idempotent, so a purchase that arrives through either one is
 * applied once.
 *
 * Nothing here may fail the order write. A missed decrement is a refund; a
 * blocked sale is lost revenue.
 */
const sendgrid_inbox_1 = require("../api/inbox/services/sendgrid-inbox");
const inventory_apply_1 = require("../services/inventory-apply");
const ORDER_UID = 'api::order.order';
function registerMiddleware({ strapi }) {
    strapi.documents.use(async (context, next) => {
        const result = await next();
        if (context.uid !== ORDER_UID || !['create', 'update'].includes(context.action)) {
            return result;
        }
        const documentId = result?.documentId;
        if (!documentId) {
            return result;
        }
        try {
            await runOrderSideEffects(strapi, documentId);
        }
        catch (error) {
            strapi.log.error('[order.middleware] side effects failed', {
                documentId,
                error: error instanceof Error ? error.message : String(error),
            });
        }
        return result;
    });
}
async function runOrderSideEffects(strapi, documentId) {
    const order = await strapi.documents(ORDER_UID).findOne({
        documentId,
        populate: ['details', 'details.product', 'shipping_address', 'store', 'store.owner', 'store.users'],
    });
    if (!order || order.order_status !== 'paid') {
        return;
    }
    await ensureInboxThread(strapi, order);
    await (0, inventory_apply_1.applyOrderInventory)(strapi, documentId);
}
async function ensureInboxThread(strapi, order) {
    const extra = order.extra && typeof order.extra === 'object' ? order.extra : {};
    if (extra.order_inbox_thread_created) {
        return;
    }
    try {
        const thread = await (0, sendgrid_inbox_1.ensureOrderInboxThreadRecord)({ strapi, order });
        if (!thread?.created) {
            return;
        }
        await strapi.db.query(ORDER_UID).update({
            where: { documentId: order.documentId },
            data: {
                extra: {
                    ...extra,
                    order_inbox_thread_created: true,
                    order_inbox_thread_created_at: new Date().toISOString(),
                    ...(thread.threadKey ? { order_inbox_thread_key: thread.threadKey } : {}),
                },
            },
        });
    }
    catch (error) {
        strapi.log.warn('[order.middleware] inbox thread failed', {
            documentId: order.documentId,
            error: error instanceof Error ? error.message : String(error),
        });
    }
}
