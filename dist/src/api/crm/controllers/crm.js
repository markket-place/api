"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const api_auth_1 = require("../../../services/api-auth");
const crm_1 = require("../services/crm");
function getStoreRef(ctx) {
    return String(ctx.query?.storeRef || ctx.query?.store || '').trim();
}
function getPagination(ctx) {
    const page = Math.max(1, parseInt(String(ctx.query?.page || '1'), 10));
    const pageSize = Math.min(100, Math.max(1, parseInt(String(ctx.query?.pageSize || '25'), 10)));
    return {
        page,
        skip: (page - 1) * pageSize,
        limit: pageSize,
    };
}
function getRelationStoreDocumentIds(resource, relationField) {
    const relationValue = resource?.[relationField];
    const values = Array.isArray(relationValue) ? relationValue : relationValue ? [relationValue] : [];
    return values
        .map((entry) => String(entry?.documentId || entry?.id || '').trim())
        .filter(Boolean);
}
function summarizeOrderInboxThread(messages) {
    const rows = Array.isArray(messages) ? messages.filter(Boolean) : [];
    if (rows.length === 0) {
        return null;
    }
    const sorted = [...rows].sort((left, right) => {
        const leftTime = new Date(left?.createdAt || 0).getTime();
        const rightTime = new Date(right?.createdAt || 0).getTime();
        return rightTime - leftTime;
    });
    const latest = sorted[0];
    const anchor = sorted.find((row) => row?.ThreadKey) || latest;
    return {
        documentId: anchor?.documentId || latest?.documentId || null,
        threadKey: anchor?.threadKey || null,
        messagesCount: rows.length,
        customerEmail: latest?.email || null,
        latestMessageAt: latest?.createdAt || null,
        latestDirection: latest?.direction || null,
        latestSubject: latest?.name || null,
        latestEstado: latest?.message_status || null,
        latestPreview: String(latest?.Message || '').trim().slice(0, 180) || null,
    };
}
async function requireStoreScopedResource(ctx, scope, documentType, documentId, relationField, resourceLabel) {
    const normalizedDocumentId = String(documentId || '').trim();
    if (!normalizedDocumentId) {
        ctx.badRequest(`${resourceLabel} documentId is required`);
        return null;
    }
    const resource = await strapi.documents(documentType).findOne({
        documentId: normalizedDocumentId,
        populate: [relationField],
    });
    if (!resource) {
        ctx.notFound(`${resourceLabel} not found`);
        return null;
    }
    const storeIds = getRelationStoreDocumentIds(resource, relationField);
    const allowed = storeIds.includes(String(scope.store.documentId));
    if (!allowed) {
        ctx.forbidden('Access denied');
        return null;
    }
    return resource;
}
async function requireStoreScope(ctx) {
    const user = (0, api_auth_1.requireUser)(ctx);
    if (!user) {
        return null;
    }
    const storeRef = getStoreRef(ctx);
    if (!storeRef) {
        ctx.badRequest('storeRef query parameter is required');
        return null;
    }
    const access = await (0, api_auth_1.checkStoreAccess)(strapi, user.id, storeRef);
    if (!access?.store || !access?.hasAccess) {
        ctx.forbidden(api_auth_1.ERRORS.STORE_NOT_FOUND);
        return null;
    }
    return { user, store: access.store, isAdmin: access.isAdmin };
}
exports.default = {
    /**
     * GET /api/crm/orders?storeRef=...&status=...&q=...&page=1&pageSize=25
     */
    async orders(ctx) {
        const scope = await requireStoreScope(ctx);
        if (!scope) {
            return;
        }
        const { page, skip, limit } = getPagination(ctx);
        const status = String(ctx.query?.status || '').trim();
        const q = String(ctx.query?.q || '').trim();
        const filters = {
            store: { documentId: scope.store.documentId },
        };
        if (status) {
            filters.Status = status;
        }
        if (q) {
            filters.$or = [
                { uuid: { $containsi: q } },
                { stripe_payment_id: { $containsi: q } },
                { shipping_address: { email: { $containsi: q } } },
            ];
        }
        const [items, total] = await Promise.all([
            // @TODO: include inbox_messages
            strapi.documents('api::order.order').findMany({
                filters,
                populate: ['buyer', 'shipments', 'shipping_address'],
                sort: ['createdAt:desc'],
                skip,
                limit,
            }),
            strapi.documents('api::order.order').count({ filters }),
        ]);
        const data = (items || []).map((item) => {
            const { extensions, inbox_messages = [], ...rest } = item;
            return {
                ...rest,
                inbox_thread: summarizeOrderInboxThread(inbox_messages),
            };
        });
        return ctx.send({
            ok: true,
            data,
            pagination: {
                page,
                pageSize: limit,
                total,
                pages: Math.ceil(total / limit),
            },
        });
    },
    /**
     * GET /api/crm/subscribers?storeRef=...&syncStatus=...&q=...&page=1&pageSize=25
     */
    async subscribers(ctx) {
        const scope = await requireStoreScope(ctx);
        if (!scope) {
            return;
        }
        const { page, skip, limit } = getPagination(ctx);
        const syncStatus = String(ctx.query?.syncStatus || '').trim();
        const q = String(ctx.query?.q || '').trim();
        const filters = {
            stores: { documentId: scope.store.documentId },
        };
        if (syncStatus) {
            filters.sync_status = syncStatus;
        }
        if (q) {
            filters.$or = [
                { Email: { $containsi: q } },
                { sendgrid_contact_id: { $containsi: q } },
            ];
        }
        const [items, total] = await Promise.all([
            strapi.documents('api::subscriber.subscriber').findMany({
                filters,
                populate: ['lists'],
                sort: ['createdAt:desc'],
                skip,
                limit,
            }),
            strapi.documents('api::subscriber.subscriber').count({ filters }),
        ]);
        const data = (items || []).map((item) => {
            const { extensions, ...rest } = item;
            return rest;
        });
        return ctx.send({
            ok: true,
            data,
            pagination: {
                page,
                pageSize: limit,
                total,
                pages: Math.ceil(total / limit),
            },
        });
    },
    /**
     * GET /api/crm/newsletters?storeRef=...&status=...&q=...&page=1&pageSize=25
     */
    async newsletters(ctx) {
        const scope = await requireStoreScope(ctx);
        if (!scope) {
            return;
        }
        const { page, skip, limit } = getPagination(ctx);
        const status = String(ctx.query?.status || '').trim();
        const q = String(ctx.query?.q || '').trim();
        const filters = {
            store: { documentId: scope.store.documentId },
        };
        if (status) {
            filters.status = status;
        }
        if (q) {
            filters.$or = [
                { title: { $containsi: q } },
                { subject: { $containsi: q } },
                { slug: { $containsi: q } },
            ];
        }
        const [items, total] = await Promise.all([
            strapi.documents('api::subscriber.newsletter').findMany({
                filters,
                populate: ['target_lists'],
                sort: ['createdAt:desc'],
                skip,
                limit,
            }),
            strapi.documents('api::subscriber.newsletter').count({ filters }),
        ]);
        const data = (items || []).map((item) => {
            const { extensions, ...rest } = item;
            return rest;
        });
        return ctx.send({
            ok: true,
            data,
            pagination: {
                page,
                pageSize: limit,
                total,
                pages: Math.ceil(total / limit),
            },
        });
    },
    /**
     * GET /api/crm/customers?storeRef=...&q=...&page=1&pageSize=25
     * Lightweight rollup from orders + subscribers for CRM list views.
     */
    async customers(ctx) {
        const scope = await requireStoreScope(ctx);
        if (!scope) {
            return;
        }
        const { page, skip, limit } = getPagination(ctx);
        const q = String(ctx.query?.q || '').trim().toLowerCase();
        const [orders, subscribers, rsvps] = await Promise.all([
            strapi.documents('api::order.order').findMany({
                filters: {
                    store: { documentId: scope.store.documentId },
                    ...(q ? {
                        $or: [
                            { uuid: { $containsi: q } },
                            { STRIPE_PAYMENT_ID: { $containsi: q } },
                        ],
                    } : {}),
                },
                sort: ['createdAt:desc'],
                limit: q ? 250 : 200,
            }),
            strapi.documents('api::subscriber.subscriber').findMany({
                filters: {
                    stores: { documentId: scope.store.documentId },
                    ...(q ? {
                        $or: [
                            { email: { $containsi: q } },
                            { sendgrid_contact_id: { $containsi: q } },
                        ],
                    } : {}),
                },
                sort: ['createdAt:desc'],
                limit: q ? 250 : 200,
            }),
            strapi.documents('api::rsvp.rsvp').findMany({
                filters: {
                    store: { documentId: scope.store.documentId },
                    ...(q ? {
                        $or: [
                            { email: { $containsi: q } },
                            { name: { $containsi: q } },
                        ],
                    } : {}),
                },
                sort: ['createdAt:desc'],
                limit: q ? 250 : 200,
            }),
        ]);
        const emptyRecord = (email) => ({
            email,
            name: null,
            ordersCount: 0,
            totalSpent: 0,
            lastOrderAt: null,
            rsvpsCount: 0,
            lastRsvpAt: null,
            subscriber: null,
        });
        const byEmail = new Map();
        for (const order of orders || []) {
            const email = String(order?.shipping_address?.email || '').trim().toLowerCase();
            if (!email) {
                continue;
            }
            const prev = byEmail.get(email) || emptyRecord(email);
            if (!prev.name && order?.shipping_address?.name) {
                prev.name = order.shipping_address.name;
            }
            prev.ordersCount += 1;
            prev.totalSpent += Number(order?.Amount || 0);
            const createdAt = order?.createdAt || null;
            if (createdAt && (!prev.lastOrderAt || new Date(createdAt) > new Date(prev.lastOrderAt))) {
                prev.lastOrderAt = createdAt;
            }
            byEmail.set(email, prev);
        }
        for (const rsvp of rsvps || []) {
            const email = String(rsvp?.email || '').trim().toLowerCase();
            if (!email) {
                continue;
            }
            const prev = byEmail.get(email) || emptyRecord(email);
            if (!prev.name && rsvp?.name) {
                prev.name = rsvp.name;
            }
            prev.rsvpsCount += 1;
            const createdAt = rsvp?.createdAt || null;
            if (createdAt && (!prev.lastRsvpAt || new Date(createdAt) > new Date(prev.lastRsvpAt))) {
                prev.lastRsvpAt = createdAt;
            }
            byEmail.set(email, prev);
        }
        for (const sub of subscribers || []) {
            const email = String(sub?.Email || '').trim().toLowerCase();
            if (!email) {
                continue;
            }
            const prev = byEmail.get(email) || emptyRecord(email);
            if (!prev.name && sub?.Name) {
                prev.name = sub.Name;
            }
            prev.subscriber = {
                documentId: sub.documentId,
                active: !!sub.is_active,
                sync_status: sub.sync_status,
                unsubscribed_at: sub.unsubscribed_at || null,
            };
            byEmail.set(email, prev);
        }
        let data = Array.from(byEmail.values());
        if (q) {
            data = data.filter((item) => item.email.includes(q) || (item.name || '').toLowerCase().includes(q));
        }
        data.sort((a, b) => b.totalSpent - a.totalSpent);
        const total = data.length;
        const paged = data.slice(skip, skip + limit);
        return ctx.send({
            ok: true,
            data: paged,
            pagination: {
                page,
                pageSize: limit,
                total,
                pages: Math.ceil(total / limit),
            },
        });
    },
    /**
     * GET /api/pagos/connect?storeRef=...
     */
    async stripeConnectStatus(ctx) {
        const scope = await requireStoreScope(ctx);
        if (!scope) {
            return;
        }
        const stripeTest = String(ctx.query?.stripe_test || '').trim() === '1'
            || String(ctx.query?.stripe_test || '').trim().toLowerCase() === 'true';
        const statusResult = await (0, crm_1.syncStripeConnectStatus)({
            storeDocumentId: scope.store.documentId,
            stripeTest,
        });
        return ctx.send({
            ok: statusResult.ok,
            data: {
                store: {
                    documentId: scope.store.documentId,
                    slug: scope.store.slug,
                    title: scope.store.title,
                },
                stripe_connect: statusResult.data,
            },
            integrations: {
                required: (0, crm_1.getIntegrationPlan)().stripeConnect,
            },
            reason: statusResult.reason || null,
        });
    },
    /**
     * POST /api/pagos/connect/onboarding?storeRef=...
     * Placeholder for Stripe Connect account/onboarding link creation.
     */
    async createStripeConnectOnboardingLink(ctx) {
        const scope = await requireStoreScope(ctx);
        if (!scope) {
            return;
        }
        const body = ctx.request?.body || {};
        const payload = body.data && typeof body.data === 'object' ? body.data : body;
        const stripeTest = String(ctx.query?.stripe_test || '').trim() === '1'
            || String(ctx.query?.stripe_test || '').trim().toLowerCase() === 'true';
        const result = await (0, crm_1.createStripeConnectLink)({
            storeDocumentId: scope.store.documentId,
            refreshUrl: payload.refreshUrl,
            returnUrl: payload.returnUrl,
            country: payload.country,
            stripeTest,
            linkType: 'account_onboarding',
        });
        return ctx.send(result);
    },
    /**
     * POST /api/pagos/connect/resume?storeRef=...
     * Alias to create/recreate onboarding link for incomplete accounts.
     */
    async resumeStripeConnectOnboarding(ctx) {
        const scope = await requireStoreScope(ctx);
        if (!scope) {
            return;
        }
        const body = ctx.request?.body || {};
        const payload = body.data && typeof body.data === 'object' ? body.data : body;
        const stripeTest = String(ctx.query?.stripe_test || '').trim() === '1'
            || String(ctx.query?.stripe_test || '').trim().toLowerCase() === 'true';
        const result = await (0, crm_1.createStripeConnectLink)({
            storeDocumentId: scope.store.documentId,
            refreshUrl: payload.refreshUrl,
            returnUrl: payload.returnUrl,
            country: payload.country,
            stripeTest,
            linkType: 'account_onboarding',
        });
        return ctx.send(result);
    },
    /**
     * POST /api/pagos/connect/review-link?storeRef=...
     * Create Stripe account_update link for requirements review.
     */
    async createStripeConnectReviewLink(ctx) {
        const scope = await requireStoreScope(ctx);
        if (!scope) {
            return;
        }
        const body = ctx.request?.body || {};
        const payload = body.data && typeof body.data === 'object' ? body.data : body;
        const stripeTest = String(ctx.query?.stripe_test || '').trim() === '1'
            || String(ctx.query?.stripe_test || '').trim().toLowerCase() === 'true';
        const result = await (0, crm_1.createStripeConnectLink)({
            storeDocumentId: scope.store.documentId,
            refreshUrl: payload.refreshUrl,
            returnUrl: payload.returnUrl,
            stripeTest,
            linkType: 'account_update',
        });
        return ctx.send(result);
    },
    /**
     * POST /api/pagos/connect/dashboard-link?storeRef=...
     * Create temporary Express dashboard login link.
     */
    async createStripeConnectDashboardLink(ctx) {
        const scope = await requireStoreScope(ctx);
        if (!scope) {
            return;
        }
        const body = ctx.request?.body || {};
        const payload = body.data && typeof body.data === 'object' ? body.data : body;
        const stripeTest = String(ctx.query?.stripe_test || '').trim() === '1'
            || String(ctx.query?.stripe_test || '').trim().toLowerCase() === 'true';
        const result = await (0, crm_1.createStripeConnectDashboardLink)({
            storeDocumentId: scope.store.documentId,
            returnUrl: payload.returnUrl,
            stripeTest,
        });
        return ctx.send(result);
    },
    /**
     * POST /api/crm/subscribers/:documentId/sync?storeRef=...
     * Placeholder for SendGrid subscriber sync orchestration.
     */
    async syncSubscriber(ctx) {
        const scope = await requireStoreScope(ctx);
        if (!scope) {
            return;
        }
        const subscriberDocumentId = String(ctx.params?.documentId || '').trim();
        const subscriber = await requireStoreScopedResource(ctx, scope, 'api::subscriber.subscriber', subscriberDocumentId, 'stores', 'subscriber');
        if (!subscriber) {
            return;
        }
        const result = await (0, crm_1.placeholderSyncSubscriber)({
            storeDocumentId: scope.store.documentId,
            subscriberDocumentId,
        });
        return ctx.send(result);
    },
    /**
     * POST /api/crm/newsletters/:documentId/send?storeRef=...
     * Placeholder for SendGrid newsletter send orchestration.
     */
    async sendNewsletter(ctx) {
        const scope = await requireStoreScope(ctx);
        if (!scope) {
            return;
        }
        const newsletterDocumentId = String(ctx.params?.documentId || '').trim();
        const newsletter = await requireStoreScopedResource(ctx, scope, 'api::subscriber.newsletter', newsletterDocumentId, 'store', 'newsletter');
        if (!newsletter) {
            return;
        }
        const body = ctx.request?.body || {};
        const payload = body.data && typeof body.data === 'object' ? body.data : body;
        const mode = payload.mode === 'transactional' ? 'transactional' : 'single_send';
        const result = await (0, crm_1.placeholderSendNewsletter)({
            storeDocumentId: scope.store.documentId,
            newsletterDocumentId,
            mode,
        });
        return ctx.send(result);
    },
};
