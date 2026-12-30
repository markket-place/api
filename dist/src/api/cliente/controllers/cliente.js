"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const api_auth_1 = require("../../../services/api-auth");
const email_template_1 = require("../../markket/services/notification/email.template");
function getBuyerEmail(ctx) {
    const user = (0, api_auth_1.requireUser)(ctx);
    if (!user) {
        return null;
    }
    const email = String(user.email || '').trim().toLowerCase();
    if (!email) {
        ctx.unauthorized('Authenticated user email is required');
        return null;
    }
    return email;
}
function getPagination(ctx) {
    const page = Math.max(1, parseInt(String(ctx.query?.page || '1'), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(ctx.query?.pageSize || '25'), 10)));
    return {
        page,
        skip: (page - 1) * limit,
        limit,
    };
}
function sanitizeBuyerOrder(order) {
    if (!order) {
        return null;
    }
    const { extensions, extra, payment_attempts, stripe_payment_id, ...rest } = order;
    return rest;
}
exports.default = {
    /**
    * GET /api/cliente/rsvps/:documentId
     * Public RSVP lookup used by email deep links / QR scans.
     */
    async rsvp(ctx) {
        const documentId = String(ctx.params?.documentId || '').trim();
        if (!documentId) {
            return ctx.badRequest('documentId is required');
        }
        const rsvp = await strapi.documents('api::rsvp.rsvp').findOne({
            documentId,
            populate: ['event', 'event.stores', 'store', 'store.favicon'],
        });
        if (!rsvp) {
            return ctx.notFound('RSVP not found');
        }
        const event = rsvp.event || null;
        const store = rsvp.store || (Array.isArray(event?.stores) ? event.stores[0] : null);
        return ctx.send({
            ok: true,
            data: {
                documentId: rsvp.documentId,
                name: rsvp.name || null,
                email: rsvp.email ? (0, email_template_1.maskEmail)(rsvp.email) : null,
                approved: rsvp.approved ?? null,
                event: event
                    ? {
                        documentId: event.documentId,
                        name: event.Name || null,
                        slug: event.slug || null,
                        startDate: event.startDate || null,
                        endDate: event.endDate || null,
                    }
                    : null,
                store: store
                    ? {
                        documentId: store.documentId,
                        Name: store.Name || null,
                        slug: store.slug || null,
                    }
                    : null,
            },
        });
    },
    /**
     * GET /api/cliente/subscription/:documentId
     * Public — returns masked subscriber info for a "manage subscription" frontend page.
     */
    async subscription(ctx) {
        const documentId = String(ctx.params?.documentId || '').trim();
        if (!documentId) {
            return ctx.badRequest('documentId is required');
        }
        const subscriber = await strapi.documents('api::subscriber.subscriber').findOne({
            documentId,
            populate: ['stores'],
        });
        if (!subscriber) {
            return ctx.notFound('Subscription not found');
        }
        const store = Array.isArray(subscriber.stores) ? subscriber.stores[0] : null;
        const maskedEmail = (0, email_template_1.maskEmail)(subscriber.Email);
        const isActive = subscriber.is_active !== false && !subscriber.unsubscribed_at;
        return ctx.send({
            ok: true,
            data: {
                documentId: subscriber.documentId,
                email: maskedEmail,
                active: isActive,
                status: isActive ? 'active' : 'unsubscribed',
                unsubscribed_at: subscriber.unsubscribed_at || null,
                store: store
                    ? { documentId: store.documentId, Name: store.Name || null, slug: store.slug || null }
                    : null,
            },
        });
    },
    /**
     * DELETE /api/cliente/subscription/:documentId
     * Public — unsubscribes a subscriber by their documentId without requiring auth.
     */
    async unsubscribeSubscription(ctx) {
        const documentId = String(ctx.params?.documentId || '').trim();
        if (!documentId) {
            return ctx.badRequest('documentId is required');
        }
        const subscriber = await strapi.documents('api::subscriber.subscriber').findOne({
            documentId,
            populate: ['stores'],
        });
        if (!subscriber) {
            return ctx.notFound('Subscription not found');
        }
        const store = Array.isArray(subscriber.stores) ? subscriber.stores[0] : null;
        if (!store?.documentId) {
            return ctx.badRequest('No store associated with this subscription');
        }
        const result = await strapi.service('api::subscriber.subscriber').unsubscribeFromStore({
            email: subscriber.Email,
            storeDocumentId: store.documentId,
        });
        if (!result?.success) {
            return ctx.badRequest(result?.message || 'Failed to unsubscribe');
        }
        return ctx.send({ ok: true, message: 'Unsubscribed successfully' });
    },
    /**
      * GET /api/cliente/orders?storeRef=...&status=...&q=...&page=1&pageSize=25
     * Returns buyer orders by matching authenticated user email against Shipping_Address.email.
     */
    async orders(ctx) {
        const email = getBuyerEmail(ctx);
        if (!email) {
            return;
        }
        const { page, skip, limit } = getPagination(ctx);
        const storeRef = String(ctx.query?.storeRef || '').trim();
        const status = String(ctx.query?.status || '').trim();
        const q = String(ctx.query?.q || '').trim();
        const filters = {
            shipping_address: {
                email: {
                    $eqi: email,
                },
            },
        };
        if (storeRef) {
            filters.store = { $or: [{ documentId: storeRef }, { slug: storeRef }] };
        }
        if (status) {
            filters.Status = status;
        }
        if (q) {
            filters.$or = [
                { uuid: { $containsi: q } },
                { currency: { $containsi: q } },
            ];
        }
        const [items, total] = await Promise.all([
            strapi.documents('api::order.order').findMany({
                filters,
                populate: ['store', 'shipping_address', 'details.product', 'details.product.thumbnail', 'shipments'],
                sort: ['createdAt:desc'],
                skip,
                limit,
            }),
            strapi.documents('api::order.order').count({ filters }),
        ]);
        return ctx.send({
            ok: true,
            data: (items || []).map(sanitizeBuyerOrder),
            pagination: {
                page,
                pageSize: limit,
                total,
                pages: Math.ceil(total / limit),
            },
        });
    },
    /**
      * GET /api/cliente/orders/:documentId
     */
    async order(ctx) {
        const email = getBuyerEmail(ctx);
        if (!email) {
            return;
        }
        const documentId = String(ctx.params?.documentId || '').trim();
        if (!documentId) {
            return ctx.badRequest('documentId is required');
        }
        const items = await strapi.documents('api::order.order').findMany({
            filters: {
                documentId: { $eq: documentId },
                shipping_address: {
                    email: {
                        $eqi: email,
                    },
                },
            },
            populate: ['store', 'shipping_address', 'details.product', 'details.product.thumbnail', 'shipments'],
            limit: 1,
        });
        const order = items?.[0] || null;
        if (!order) {
            return ctx.notFound('Order not found');
        }
        return ctx.send({
            ok: true,
            data: sanitizeBuyerOrder(order),
        });
    },
    /**
      * POST /api/cliente/orders/:documentId/subscribe
     * Reuses subscriber service to add buyer email to the store default subscriber list.
     */
    async subscribeFromOrder(ctx) {
        const email = getBuyerEmail(ctx);
        if (!email) {
            return;
        }
        const documentId = String(ctx.params?.documentId || '').trim();
        if (!documentId) {
            return ctx.badRequest('documentId is required');
        }
        const items = await strapi.documents('api::order.order').findMany({
            filters: {
                documentId: { $eq: documentId },
                shipping_address: {
                    email: {
                        $eqi: email,
                    },
                },
            },
            populate: ['store'],
            limit: 1,
        });
        const order = items?.[0] || null;
        if (!order) {
            return ctx.notFound('Order not found');
        }
        const storeDocumentId = String(order?.store?.documentId || '').trim();
        if (!storeDocumentId) {
            return ctx.badRequest('Order store is missing');
        }
        const result = await strapi.service('api::subscriber.subscriber').subscribeAndQueueSync({
            email,
            storeDocumentId,
            source: 'cliente_order_subscribe',
        });
        return ctx.send({
            ok: !!result?.success,
            message: result?.message || 'Subscription request processed',
            data: result?.data || null,
            error: result?.error,
        });
    },
};
