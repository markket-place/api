"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * order controller
 */
const node_crypto_1 = __importDefault(require("node:crypto"));
const strapi_1 = require("@strapi/strapi");
const order_1 = require("../services/order");
const ALLOWED_ORDER_STATUSES = new Set([
    'open',
    'pending',
    'paid',
    'complete',
    'refunded',
    'shipped',
    'invalid',
    'suspicious',
    'refuted',
]);
const ALLOWED_BILLING_TYPES = new Set(['one_time', 'recurring']);
const ALLOWED_BILLING_INTERVALS = new Set(['day', 'week', 'month', 'year']);
function normalizeStoreRelation(rawStore) {
    if (typeof rawStore === 'string' || typeof rawStore === 'number') {
        const normalized = typeof rawStore === 'string' ? rawStore.trim() : rawStore;
        return normalized === '' ? undefined : normalized;
    }
    if (rawStore && typeof rawStore === 'object') {
        const candidate = rawStore;
        if (typeof candidate.documentId === 'string' && candidate.documentId.trim()) {
            return candidate.documentId.trim();
        }
        if (typeof candidate.id === 'number' ||
            (typeof candidate.id === 'string' && candidate.id.trim())) {
            return candidate.id;
        }
        const firstConnect = Array.isArray(candidate.connect)
            ? candidate.connect[0]
            : candidate.connect;
        if (firstConnect) {
            if (typeof firstConnect.documentId === 'string' && firstConnect.documentId.trim()) {
                return firstConnect.documentId.trim();
            }
            if (typeof firstConnect.id === 'number' ||
                (typeof firstConnect.id === 'string' && firstConnect.id.trim())) {
                return firstConnect.id;
            }
        }
    }
    return undefined;
}
function buildSchemaOrderPayload(source, options = {}) {
    const payload = {};
    if (options.storeDocumentId) {
        payload.store = options.storeDocumentId;
    }
    if (options.isCreate) {
        payload.uuid = options.uuid || node_crypto_1.default.randomUUID();
    }
    if (source.amount !== undefined) {
        payload.amount = source.amount;
    }
    if (source.currency !== undefined) {
        payload.currency = source.currency;
    }
    if (source.order_status !== undefined) {
        if (typeof source.order_status === 'string' && ALLOWED_ORDER_STATUSES.has(source.order_status)) {
            payload.order_status = source.order_status;
        }
    }
    else if (options.isCreate) {
        payload.order_status = 'open';
    }
    if (source.stripe_payment_id !== undefined) {
        payload.stripe_payment_id = source.stripe_payment_id;
    }
    if (source.shipping_address !== undefined) {
        payload.shipping_address = source.shipping_address;
    }
    if (source.billing_type !== undefined) {
        if (typeof source.billing_type === 'string' && ALLOWED_BILLING_TYPES.has(source.billing_type)) {
            payload.billing_type = source.billing_type;
        }
    }
    else if (options.isCreate) {
        payload.billing_type = 'one_time';
    }
    if (source.billing_interval !== undefined) {
        if (source.billing_interval === null ||
            (typeof source.billing_interval === 'string' &&
                ALLOWED_BILLING_INTERVALS.has(source.billing_interval))) {
            payload.billing_interval = source.billing_interval;
        }
    }
    if (source.billing_interval_count !== undefined) {
        payload.billing_interval_count = source.billing_interval_count;
    }
    else if (options.isCreate) {
        payload.billing_interval_count = 0;
    }
    if (source.details !== undefined) {
        payload.details = source.details;
    }
    if (source.buyer !== undefined) {
        payload.buyer = source.buyer;
    }
    if (source.payment_attempts !== undefined) {
        payload.payment_attempts = source.payment_attempts;
    }
    if (source.extra !== undefined) {
        payload.extra = source.extra;
    }
    else if (options.isCreate) {
        payload.extra = {};
    }
    return payload;
}
function stripExtensions(record) {
    if (!record)
        return null;
    const { extensions: _extensions, ...rest } = record;
    return rest;
}
exports.default = strapi_1.factories.createCoreController('api::order.order', ({ strapi }) => ({
    /**
     * Override find to exclude extensions from client responses
     */
    async find(ctx) {
        const { data, meta } = await super.find(ctx);
        const sanitized = Array.isArray(data) ? data.map(item => {
            const { extensions, ...rest } = item;
            return rest;
        }) : data;
        return { data: sanitized, meta };
    },
    /**
     * Override findOne to exclude extensions from client responses
     */
    async findOne(ctx) {
        const { data, meta } = await super.findOne(ctx);
        if (data) {
            const { extensions, ...rest } = data;
            return { data: rest, meta };
        }
        return { data, meta };
    },
    /**
     * POST /api/orders
     * Create a guest cart order. Requires `data.store_id` (or `data.store`) and
     * populates schema defaults (`order_status: 'open'`, `billing_type: 'one_time'`,
     * `billing_interval_count: 0`, `extra: {}`, and generated `uuid`).
     */
    async createGuestOrder(ctx) {
        const body = ctx.request.body ?? {};
        const rawData = body && typeof body.data === 'object' && !Array.isArray(body.data)
            ? body.data
            : body;
        const storeRef = rawData.store_id ?? rawData.store;
        if (!storeRef) {
            return ctx.badRequest('store or store_id is required');
        }
        // Remove relation/custom fields before sanitizeInput so Public role permissions don't reject them
        const { store, store_id, uuid: _ignoredUuid, order_status: _ignoredStatus, ...scalarAndComponentData } = rawData;
        const sanitized = await this.sanitizeInput(scalarAndComponentData, ctx);
        const numericId = Number(storeRef);
        const storeRecord = await strapi.db.query('api::store.store').findOne({
            where: {
                $or: [
                    { documentId: String(storeRef) },
                    ...(Number.isInteger(numericId) && numericId > 0 ? [{ id: numericId }] : []),
                ],
            },
        });
        if (!storeRecord) {
            return ctx.badRequest('Store not found');
        }
        const uuid = node_crypto_1.default.randomUUID();
        const created = await strapi.documents('api::order.order').create({
            data: {
                ...(typeof sanitized === 'object' && sanitized !== null ? sanitized : {}),
                uuid,
                order_status: 'open',
                store: storeRecord.documentId,
            },
            populate: ['store', 'details', 'shipping_address'],
        });
        const output = await this.sanitizeOutput(created, ctx);
        return this.transformResponse(output);
    },
    /**
     * GET /api/orders/:uuid
     * Find a single order by its `uuid` attribute.
     */
    async findByUuid(ctx) {
        const uuid = ctx.params?.uuid?.trim();
        if (!uuid) {
            return ctx.badRequest('Missing order uuid');
        }
        await this.validateQuery(ctx);
        const sanitizedQuery = await this.sanitizeQuery(ctx);
        const matches = await strapi.documents('api::order.order').findMany({
            ...sanitizedQuery,
            filters: {
                uuid: { $eq: uuid },
            },
            limit: 1,
        });
        const order = matches[0];
        if (!order) {
            return ctx.notFound('Order not found');
        }
        const sanitizedOutput = (await this.sanitizeOutput(order, ctx));
        return this.transformResponse(stripExtensions(sanitizedOutput));
    },
    /**
     * PUT /api/orders/:uuid
     * Update an existing order matched by `:uuid`. Never overwrites `uuid` or `store`.
     */
    async updateByUuid(ctx) {
        const uuid = ctx.params?.uuid?.trim();
        if (!uuid) {
            return ctx.badRequest('Missing order uuid');
        }
        const matches = await strapi.documents('api::order.order').findMany({
            filters: {
                uuid: { $eq: uuid },
            },
            fields: ['documentId', 'uuid'],
            limit: 1,
        });
        const existingOrder = matches[0];
        if (!existingOrder) {
            return ctx.notFound('Order not found');
        }
        await this.validateQuery(ctx);
        const sanitizedQuery = await this.sanitizeQuery(ctx);
        const body = ctx.request.body ?? {};
        const rawData = (body && typeof body.data === 'object' && !Array.isArray(body.data)
            ? body.data
            : body);
        const updatePayload = buildSchemaOrderPayload(rawData, { isCreate: false });
        await this.validateInput(updatePayload, ctx);
        const sanitizedData = (await this.sanitizeInput(updatePayload, ctx));
        if (sanitizedData.details !== undefined) {
            sanitizedData.details = await (0, order_1.resolveDetailsProductRelations)(strapi, sanitizedData.details, rawData.details);
        }
        const updated = await strapi.documents('api::order.order').update({
            documentId: existingOrder.documentId,
            ...sanitizedQuery,
            populate: ['store', 'details', 'details.product', 'shipping_address'],
            data: sanitizedData,
        });
        const sanitizedOutput = (await this.sanitizeOutput(updated, ctx));
        return this.transformResponse(stripExtensions(sanitizedOutput));
    },
    // ** For logged in users buyer dashboard ** //
    async customerOrders(ctx) {
        const user = ctx.state.user;
        console.log({ user: user?.email?.lenght ?? 0 });
        if (!user || !user.email) {
            return ctx.unauthorized('xxx');
        }
        const orders = await strapi.documents('api::order.order').findMany({
            filters: {
                shipping_address: {
                    email: {
                        $containsi: user.email,
                    },
                },
            },
            populate: ['shipping_address', 'details.product', 'details.product.thumbnail'],
        });
        return orders;
    },
}));
