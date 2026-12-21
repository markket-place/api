/**
 * order controller
 */
import crypto from 'node:crypto';
import { factories } from '@strapi/strapi';
import {
  buildOrderDownloads,
  buildOrderWidgetExtensions,
  resolveDetailsProductRelations,
} from '../services/order';
import {
  getOrderInboxService,
  getOrderShipmentService,
  notifyBuyerOfOrderChangeService,
  saveOrderShipmentService,
  sendOrderInboxMessageService,
  sendOrderInboxReplyService,
} from '../services/order-extras';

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
const DOWNLOADABLE_ORDER_STATUSES = new Set(['paid', 'complete', 'shipped']);

const SERVER_OWNED_EXTRA_KEYS = [
  'inventory_decremented',
  'inventory_decremented_at',
  'order_inbox_thread_created',
  'order_inbox_thread_created_at',
  'order_inbox_thread_key',
];

function stripServerOwnedExtra(extra: unknown): Record<string, unknown> | undefined {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) {
    return undefined;
  }
  const cleaned: Record<string, unknown> = { ...(extra as Record<string, unknown>) };
  for (const key of SERVER_OWNED_EXTRA_KEYS) {
    delete cleaned[key];
  }
  return cleaned;
}

function normalizeStoreRelation(rawStore: unknown): string | number | undefined {
  if (typeof rawStore === 'string' || typeof rawStore === 'number') {
    const normalized = typeof rawStore === 'string' ? rawStore.trim() : rawStore;
    return normalized === '' ? undefined : normalized;
  }

  if (rawStore && typeof rawStore === 'object') {
    const candidate = rawStore as {
      documentId?: unknown;
      id?: unknown;
      connect?:
      | Array<{ documentId?: unknown; id?: unknown }>
      | { documentId?: unknown; id?: unknown };
    };

    if (typeof candidate.documentId === 'string' && candidate.documentId.trim()) {
      return candidate.documentId.trim();
    }
    if (
      typeof candidate.id === 'number' ||
      (typeof candidate.id === 'string' && candidate.id.trim())
    ) {
      return candidate.id;
    }

    const firstConnect = Array.isArray(candidate.connect)
      ? candidate.connect[0]
      : candidate.connect;

    if (firstConnect) {
      if (typeof firstConnect.documentId === 'string' && firstConnect.documentId.trim()) {
        return firstConnect.documentId.trim();
      }
      if (
        typeof firstConnect.id === 'number' ||
        (typeof firstConnect.id === 'string' && firstConnect.id.trim())
      ) {
        return firstConnect.id;
      }
    }
  }

  return undefined;
}

function buildSchemaOrderPayload(
  source: Record<string, any>,
  options: { isCreate?: boolean; storeDocumentId?: string; uuid?: string } = {}
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};

  if (options.storeDocumentId) {
    payload.store = options.storeDocumentId;
  }

  if (options.isCreate) {
    payload.uuid = options.uuid || crypto.randomUUID();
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
  } else if (options.isCreate) {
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
  } else if (options.isCreate) {
    payload.billing_type = 'one_time';
  }

  if (source.billing_interval !== undefined) {
    if (
      source.billing_interval === null ||
      (typeof source.billing_interval === 'string' &&
        ALLOWED_BILLING_INTERVALS.has(source.billing_interval))
    ) {
      payload.billing_interval = source.billing_interval;
    }
  }

  if (source.billing_interval_count !== undefined) {
    payload.billing_interval_count = source.billing_interval_count;
  } else if (options.isCreate) {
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
  } else if (options.isCreate) {
    payload.extra = {};
  }

  return payload;
}

function stripExtensions<T extends Record<string, unknown>>(
  record: T | null | undefined
): Omit<T, 'extensions'> | null {
  if (!record) return null;
  const { extensions: _extensions, ...rest } = record;
  return rest;
}

export default factories.createCoreController('api::order.order', ({ strapi }) => ({
  /**
   * Override find to exclude extensions from client responses
   */
  async find(ctx: any) {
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
  async findOne(ctx: any) {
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
  async createGuestOrder(ctx: any) {
    const body = ctx.request.body ?? {};
    const rawData =
      body && typeof body.data === 'object' && !Array.isArray(body.data)
        ? body.data
        : body;

    const storeRef = rawData.store_id ?? rawData.store;
    if (!storeRef) {
      return ctx.badRequest('store or store_id is required');
    }

    // Remove relation/custom fields before sanitizeInput so Public role permissions don't reject them.
    // Payment state is server-owned: guests cannot set status, payment ids, or inventory flags.
    const {
      store,
      store_id,
      uuid: _ignoredUuid,
      order_status: _ignoredStatus,
      stripe_payment_id: _ignoredPaymentId,
      payment_attempts: _ignoredAttempts,
      extra: rawExtra,
      ...scalarAndComponentData
    } = rawData;

    const safeExtra = stripServerOwnedExtra(rawExtra);
    if (safeExtra !== undefined) {
      scalarAndComponentData.extra = safeExtra;
    }

    const sanitized = await this.sanitizeInput(scalarAndComponentData, ctx);

    if (sanitized && typeof sanitized === 'object' && (sanitized as any).details !== undefined) {
      (sanitized as any).details = await resolveDetailsProductRelations(
        strapi,
        (sanitized as any).details,
        rawData.details
      );
    }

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

    const uuid = crypto.randomUUID();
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
  async findByUuid(ctx: any) {
    const uuid = ctx.params?.uuid?.trim();

    if (!uuid) {
      return ctx.badRequest('Missing order uuid');
    }

    await this.validateQuery(ctx);
    const sanitizedQuery = await this.sanitizeQuery(ctx);

    const requestedPopulate = (sanitizedQuery as any).populate;
    let populate: any;
    if (Array.isArray(requestedPopulate)) {
      populate = Array.from(new Set([...requestedPopulate, 'extensions', 'details']));
    } else if (typeof requestedPopulate === 'string' && requestedPopulate.trim() && requestedPopulate !== '*' && requestedPopulate.toLowerCase() !== 'true') {
      populate = Array.from(new Set([
        ...requestedPopulate.split(',').map((p) => p.trim()).filter(Boolean),
        'extensions',
        'details',
      ]));
    } else if (requestedPopulate && typeof requestedPopulate === 'object') {
      populate = { ...requestedPopulate, extensions: true, details: true };
    } else if (requestedPopulate === '*' || requestedPopulate === true || String(requestedPopulate).toLowerCase() === 'true') {
      // Wildcard populate already includes extensions and order details.
      populate = requestedPopulate;
    } else {
      populate = ['extensions', 'details'];
    }

    const matches = await strapi.documents('api::order.order').findMany({
      ...sanitizedQuery,
      filters: {
        uuid: { $eq: uuid },
      },
      ...(populate !== undefined ? { populate } : {}),
      limit: 1,
    });

    const order = matches[0];
    if (!order) {
      return ctx.notFound('Order not found');
    }

    const sanitizedOutput = (await this.sanitizeOutput(order, ctx)) as Record<
      string,
      unknown
    >;
    const output = stripExtensions(sanitizedOutput) as Record<string, unknown>;
    const extensions = await buildOrderWidgetExtensions(
      strapi,
      Array.isArray(order.details) ? order.details : [],
      order.extensions
    );
    const downloads = DOWNLOADABLE_ORDER_STATUSES.has(String(order.order_status))
      ? buildOrderDownloads(extensions)
      : [];

    return this.transformResponse({
      ...output,
      downloads,
    });
  },



  /**
   * PUT /api/orders/:uuid
   * Update an existing order matched by `:uuid`. Never overwrites `uuid` or `store`.
   */
  async updateByUuid(ctx: any) {
    const uuid = ctx.params?.uuid?.trim();

    if (!uuid) {
      return ctx.badRequest('Missing order uuid');
    }

    const matches = await strapi.documents('api::order.order').findMany({
      filters: {
        uuid: { $eq: uuid },
      },
      fields: ['documentId', 'uuid', 'order_status', 'stripe_payment_id'],
      limit: 1,
    });

    const existingOrder = matches[0];
    if (!existingOrder) {
      return ctx.notFound('Order not found');
    }

    await this.validateQuery(ctx);
    const sanitizedQuery = await this.sanitizeQuery(ctx);

    const body = ctx.request.body ?? {};
    const rawData = (
      body && typeof body.data === 'object' && !Array.isArray(body.data)
        ? body.data
        : body
    ) as Record<string, any>;

    // Payment state is server-owned: guests cannot set payment ids, inventory flags, or mark an order paid.
    // `extra` is omitted so a guest update cannot overwrite server-owned flags.
    const guestData: Record<string, any> = { ...rawData };
    delete guestData.stripe_payment_id;
    delete guestData.payment_attempts;
    delete guestData.extra;
    if (guestData.order_status === 'paid') {
      delete guestData.order_status;
    }

    const updatePayload = buildSchemaOrderPayload(guestData, { isCreate: false });

    await this.validateInput(updatePayload, ctx);
    const sanitizedData = (await this.sanitizeInput(updatePayload, ctx)) as Record<
      string,
      any
    >;

    if (sanitizedData.details !== undefined) {
      sanitizedData.details = await resolveDetailsProductRelations(
        strapi,
        sanitizedData.details,
        rawData.details
      );
    }

    const updated = await strapi.documents('api::order.order').update({
      documentId: existingOrder.documentId,
      ...sanitizedQuery,
      populate: ['store', 'details', 'details.product', 'shipping_address'],
      data: sanitizedData,
    });

    const sanitizedOutput = (await this.sanitizeOutput(updated, ctx)) as Record<
      string,
      unknown
    >;

    return this.transformResponse(stripExtensions(sanitizedOutput));
  },

  async getOrderInbox(ctx: any) {
    try {
      const uuid = String(ctx.params?.uuid || '').trim();
      if (!uuid) return ctx.badRequest('Missing order uuid');
      const result = await getOrderInboxService(uuid);
      if (result.status === 'not_found') return ctx.notFound('Order not found');
      return ctx.send(result);
    } catch (error: any) {
      strapi.log.error('[order] getOrderInbox failed', error);
      return ctx.internalServerError('Failed to load order inbox');
    }
  },

  async sendOrderInboxMessage(ctx: any) {
    const user = ctx.state?.user;
    if (!user?.id) return ctx.unauthorized('Authentication required');

    try {
      const uuid = String(ctx.params?.uuid || '').trim();
      if (!uuid) return ctx.badRequest('Missing order uuid');
      const result = await sendOrderInboxMessageService({
        uuid,
        userId: user.id,
        body: ctx.request?.body || {},
      });
      if (result.status === 'not_found') return ctx.notFound('Order not found');
      if (result.status === 'forbidden') return ctx.forbidden('Store access denied');
      if (result.status === 'bad_request') return ctx.badRequest(result.error);
      return ctx.send(result);
    } catch (error: any) {
      strapi.log.error('[order] sendOrderInboxMessage failed', error);
      return ctx.internalServerError('Failed to send order message');
    }
  },

  async sendOrderInboxReply(ctx: any) {
    try {
      const uuid = String(ctx.params?.uuid || '').trim();
      if (!uuid) return ctx.badRequest('Missing order uuid');
      const result = await sendOrderInboxReplyService({
        uuid,
        body: ctx.request?.body || {},
      });
      if (result.status === 'not_found') return ctx.notFound('Order not found');
      if (result.status === 'bad_request') return ctx.badRequest(result.error);
      if (result.status === 'rate_limited') return ctx.tooManyRequests(result.error);
      return ctx.send(result);
    } catch (error: any) {
      strapi.log.error('[order] sendOrderInboxReply failed', error);
      return ctx.internalServerError('Failed to send reply');
    }
  },

  async notifyBuyerOfOrderChange(ctx: any) {
    const user = ctx.state?.user;
    if (!user?.id) return ctx.unauthorized('Authentication required');

    try {
      const uuid = String(ctx.params?.uuid || '').trim();
      if (!uuid) return ctx.badRequest('Missing order uuid');
      const result = await notifyBuyerOfOrderChangeService({
        uuid,
        userId: user.id,
        body: ctx.request?.body || {},
      });
      if (result.status === 'not_found') return ctx.notFound('Order not found');
      if (result.status === 'forbidden') return ctx.forbidden('Store access denied');
      if (result.status === 'bad_request') return ctx.badRequest(result.error);
      if (result.status === 'error') return ctx.internalServerError(result.error);
      return ctx.send(result);
    } catch (error: any) {
      strapi.log.error('[order] notifyBuyerOfOrderChange failed', error);
      return ctx.internalServerError('Failed to notify buyer');
    }
  },

  async getOrderShipment(ctx: any) {
    try {
      const uuid = String(ctx.params?.uuid || '').trim();
      if (!uuid) return ctx.badRequest('Missing order uuid');
      const result = await getOrderShipmentService(uuid);
      if (result.status === 'not_found') return ctx.notFound('Order not found');
      return ctx.send(result);
    } catch (error: any) {
      strapi.log.error('[order] getOrderShipment failed', error);
      return ctx.internalServerError('Failed to load shipment');
    }
  },

  async saveOrderShipment(ctx: any) {
    const user = ctx.state?.user;
    if (!user?.id) return ctx.unauthorized('Authentication required');

    try {
      const uuid = String(ctx.params?.uuid || '').trim();
      if (!uuid) return ctx.badRequest('Missing order uuid');
      const result = await saveOrderShipmentService({
        uuid,
        userId: user.id,
        body: ctx.request?.body || {},
      });
      if (result.status === 'not_found') return ctx.notFound('Order not found');
      if (result.status === 'forbidden') return ctx.forbidden('Store access denied');
      if (result.status === 'bad_request') return ctx.badRequest(result.error);
      return ctx.send(result);
    } catch (error: any) {
      strapi.log.error('[order] saveOrderShipment failed', error);
      return ctx.internalServerError('Failed to save shipment');
    }
  },

  // ** For logged in users buyer dashboard ** //
  async customerOrders(ctx: any) {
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
