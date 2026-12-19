"use strict";
/**
 * Stripe webhook event handling service
 *
 * Processes Stripe webhook events with clear separation of concerns
 * Makes webhook handler more testable and maintainable
 *
 * @module api/markket/services/stripe-webhook-handler
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleCheckoutSessionCompleted = handleCheckoutSessionCompleted;
const stripe_fees_retriever_1 = require("./stripe-fees-retriever");
const notification_1 = require("./notification");
const stripe_1 = require("./stripe");
const inventory_apply_1 = require("../../../services/inventory-apply");
function getStrapiInstance(providedStrapi) {
    return providedStrapi || globalThis.strapi;
}
function simplifyWidgetMedia(media) {
    const list = Array.isArray(media) ? media : media ? [media] : [];
    return list
        .filter((m) => Boolean(m && typeof m === 'object'))
        .map((m) => ({
        id: m.id ?? null,
        documentId: m.documentId ?? null,
        url: m.url ?? null,
        mime: m.mime ?? null,
        alternativeText: m.alternativeText ?? null,
        name: m.name ?? null,
    }));
}
/**
 * Collects and deduplicates translated widget extensions across all products
 * in an order's line items/details, preserving any existing `order.extensions`.
 */
async function buildOrderWidgetExtensions(strapi, orderDetails, existingExtensions = []) {
    const baseExtensions = Array.isArray(existingExtensions)
        ? existingExtensions.map((ext) => ({
            key: ext.key,
            config: ext.config ?? {},
        }))
        : [];
    const seenProductKeys = new Set();
    const widgetExtensions = [];
    for (const item of orderDetails) {
        let productObj = item?.product && typeof item.product === 'object' ? item.product : null;
        const productIdOrDocId = productObj?.documentId ??
            productObj?.id ??
            (typeof item?.product === 'string' || typeof item?.product === 'number'
                ? item.product
                : typeof item?.price?.product === 'string' ||
                    typeof item?.price?.product === 'number'
                    ? item.price.product
                    : null);
        if (!productObj && productIdOrDocId !== null) {
            const matches = await strapi.documents('api::product.product').findMany({
                filters: typeof productIdOrDocId === 'string'
                    ? { documentId: { $eq: productIdOrDocId } }
                    : { id: { $eq: productIdOrDocId } },
                populate: {
                    widgets: {
                        populate: ['media'],
                    },
                },
                limit: 1,
            });
            productObj = matches[0] ?? null;
        }
        else if (productObj &&
            !Array.isArray(productObj.widgets) &&
            productObj.documentId) {
            const fullProduct = await strapi.documents('api::product.product').findOne({
                documentId: productObj.documentId,
                populate: {
                    widgets: {
                        populate: ['media'],
                    },
                },
            });
            if (fullProduct) {
                productObj = fullProduct;
            }
        }
        if (!productObj)
            continue;
        const dedupeKey = String(productObj.documentId ?? productObj.id ?? '');
        if (dedupeKey && seenProductKeys.has(dedupeKey))
            continue;
        if (dedupeKey)
            seenProductKeys.add(dedupeKey);
        widgetExtensions.push(...translateProductWidgetsToExtensions(productObj));
    }
    // Merge without duplicating identical `key` entries
    const mergedByKey = new Map();
    for (const entry of baseExtensions) {
        if (entry?.key)
            mergedByKey.set(entry.key, entry);
    }
    for (const entry of widgetExtensions) {
        if (entry?.key)
            mergedByKey.set(entry.key, entry);
    }
    return Array.from(mergedByKey.values());
}
/**
 * Translates active widgets from a product into `common.extensions_config` entries
 * (`{ key, config }`) for `order.extensions`.
 */
function translateProductWidgetsToExtensions(product) {
    if (!product || typeof product !== 'object') {
        return [];
    }
    const widgets = Array.isArray(product.widgets) ? product.widgets : [];
    const productRef = product.documentId ?? product.id ?? 'unknown';
    return widgets
        .filter((w) => w && w.is_active !== false)
        .map((w, idx) => {
        const slug = typeof w.slug === 'string' && w.slug.trim() ? w.slug.trim() : `widget_${idx}`;
        return {
            key: `widget:${productRef}:${slug}`,
            config: {
                source: 'product.widget',
                widgetId: w.id ?? null,
                widgetDocumentId: w.documentId ?? null,
                productId: product.id ?? null,
                productDocumentId: product.documentId ?? null,
                slug,
                slot: w.slot ?? null,
                is_active: w.is_active ?? true,
                items: w.items ?? null,
                meta: w.meta ?? {},
                media: simplifyWidgetMedia(w.media),
            },
        };
    });
}
/**
 * Attempt to retrieve actual Stripe fees
 *
 * @async
 * @private
 * @param {CheckoutSessionData} session - Session data
 * @returns {Promise<Record<string, any> | null>} Fee object or null
 */
async function retrieveActualFees(session) {
    if (!session.paymentIntent) {
        return null;
    }
    try {
        const stripe = (0, stripe_1.getStripeClient)(session.isTest);
        if (!stripe)
            return null;
        const balanceTxns = await stripe.balanceTransactions.list({
            source: session.paymentIntent,
            limit: 1,
        });
        if (balanceTxns.data && balanceTxns.data.length > 0) {
            const txn = balanceTxns.data[0];
            return {
                fees_cents: txn.fee,
                fees_usd: (txn.fee / 100).toFixed(2),
                net_cents: txn.net,
                net_usd: (txn.net / 100).toFixed(2),
            };
        }
    }
    catch (error) {
        console.error('[WEBHOOK_HANDLER] Fee retrieval failed:', error?.message);
    }
    return null;
}
/**
 * Build order from Stripe session data
 *
 * @private
 * @param {any} session - Stripe session object
 * @param {CheckoutSessionData} sessionData - Processed session data
 * @param {Record<string, any>} actualStripeFees - Actual fees or null
 * @returns {Object} Order data ready for creation
 */
function buildOrderData(session, sessionData, actualStripeFees, status) {
    const shippingSrc = sessionData.shipping?.address ||
        sessionData.shipping ||
        session.customer_details?.address;
    const currencyUpper = session.currency?.toUpperCase() || 'USD';
    const totalAmount = session.amount_total ? session.amount_total / 100 : 0;
    return {
        data: {
            uuid: session.metadata?.orderUuid || undefined,
            stripe_payment_id: session.id,
            amount: totalAmount,
            currency: currencyUpper,
            order_status: status || 'paid',
            store: session.metadata?.storeId || session.metadata?.store_id || null,
            shipping_address: {
                name: sessionData.shipping?.name || session.customer_details?.name,
                email: sessionData.buyerEmail,
                street: shippingSrc?.line1,
                street_2: shippingSrc?.line2,
                city: shippingSrc?.city,
                state: shippingSrc?.state,
                zipcode: shippingSrc?.postal_code,
                country: shippingSrc?.country,
            },
            payment_attempts: [
                {
                    timestamp: new Date(),
                    buyer_email: sessionData.buyerEmail,
                    payment_attempt_status: 'Succeeded',
                    reason: '',
                    session_id: session.id,
                    amount: totalAmount,
                    currency: currencyUpper,
                },
            ],
            details: session.line_items?.data?.map((item) => {
                const quantity = item.quantity || 1;
                const lineTotal = (item.amount_total || 0) / 100;
                const unitPrice = quantity > 0 ? lineTotal / quantity : lineTotal;
                const stripePriceId = typeof item.price?.id === 'string' ? item.price.id : undefined;
                const stripeProductId = typeof item.price?.product === 'string'
                    ? item.price.product
                    : item.price?.product?.id;
                return {
                    name: item.description || item.price?.product?.name || 'Order Item',
                    quantity,
                    unit_price: unitPrice,
                    total_price: lineTotal,
                    stripe_price_id: stripePriceId,
                    stripe_product_id: stripeProductId,
                    currency: currencyUpper,
                };
            }) || [],
            extra: {
                stripe_session_id: session.id,
                stripe_payment_link: sessionData.paymentLinkId,
                stripe_payment_intent: sessionData.paymentIntent,
                stripe_customer: session.customer,
                stripe_customer_details: session.customer_details,
                stripe_payment_status: session.payment_status,
                stripe_mode: session.mode,
                created_from: 'webhook_fallback',
                created_at: new Date().toISOString(),
                is_test: session.id?.startsWith('cs_test_'),
                session_metadata: session.metadata || {},
                stripe_actual_fees: actualStripeFees,
            },
        },
    };
}
/**
 * Handle Stripe checkout.session.completed webhook
 *
 * Main entry point for processing completed checkout sessions
 *
 * @async
 * @param {any} session - Stripe session from event
 * @param {boolean} isTest - Whether this is a test mode session
 * @param {any} [providedStrapi] - Optional Strapi instance
 * @returns {Promise<OrderData>} Updated order data
 */
async function handleCheckoutSessionCompleted(session, isTest, providedStrapi) {
    const strapi = getStrapiInstance(providedStrapi);
    const sessionData = {
        paymentIntent: session.payment_intent,
        paymentLinkId: session.payment_link,
        shipping: session.shipping_details || session.customer_details || session?.shipping,
        buyerEmail: session.customer_details?.email,
        isTest,
        sessionId: session.id,
    };
    // Attempt immediate fee retrieval
    const actualStripeFees = await retrieveActualFees(sessionData);
    const metaOrderDocId = session.metadata?.orderDocumentId;
    const metaOrderUuid = session.metadata?.orderUuid;
    const lookupIds = [
        session.id,
        sessionData.paymentLinkId,
        sessionData.paymentIntent,
    ].filter(Boolean);
    const populateFields = [
        'store.users',
        'store.settings',
        'shipping_address',
        'buyer',
        'details',
        'payment_attempts',
    ];
    // Find existing order via session metadata first, then stripe_payment_id
    let order = metaOrderDocId || metaOrderUuid
        ? await strapi.db.query('api::order.order').findOne({
            where: {
                $or: [
                    ...(metaOrderDocId ? [{ documentId: metaOrderDocId }] : []),
                    ...(metaOrderUuid ? [{ uuid: metaOrderUuid }] : []),
                ],
            },
            populate: populateFields,
        })
        : null;
    if (!order && lookupIds.length > 0) {
        order = await strapi.db.query('api::order.order').findOne({
            where: {
                stripe_payment_id: { $in: lookupIds },
            },
            populate: populateFields,
        });
    }
    if (!order) {
        console.log('[stripe-webhook-handler]:creating:order');
        const orderData = buildOrderData(session, sessionData, actualStripeFees, 'paid');
        order = await strapi.service('api::order.order').create({
            ...orderData,
            populate: [
                'shipping_address',
                'store',
                'store.users',
                'store.settings',
                'details',
                'extensions',
            ],
        });
    }
    else {
        console.log('[stripe-webhook-handler]:updating:order');
        const prevAttempts = Array.isArray(order.payment_attempts)
            ? order.payment_attempts
            : [];
        const newAttempt = {
            timestamp: new Date(),
            buyer_email: sessionData.buyerEmail,
            payment_attempt_status: 'Succeeded',
            reason: '',
            session_id: session.id,
        };
        console.log(`updating:order:${order.documentId}`);
        try {
            const orderDetailsForWidgets = Array.isArray(order.details) && order.details.length > 0
                ? order.details
                : (session.line_items?.data ?? []);
            const extensions = await buildOrderWidgetExtensions(strapi, orderDetailsForWidgets, order.extensions);
            const shippingSrc = sessionData.shipping?.address ||
                sessionData.shipping ||
                session.customer_details?.address;
            order = await strapi.service('api::order.order').update(order.documentId, {
                populate: [
                    'shipping_address',
                    'store',
                    'store.users',
                    'store.settings',
                    'details',
                    'extensions',
                ],
                data: {
                    order_status: 'paid',
                    stripe_payment_id: order.stripe_payment_id || session.id,
                    payment_attempts: [...prevAttempts, newAttempt],
                    ...(extensions !== undefined ? { extensions } : {}),
                    shipping_address: {
                        name: sessionData.shipping?.name ||
                            session.customer_details?.name ||
                            order?.shipping_address?.name,
                        email: sessionData.buyerEmail || order?.shipping_address?.email,
                        street: shippingSrc?.line1 || order?.shipping_address?.street,
                        street_2: shippingSrc?.line2 || order?.shipping_address?.street_2,
                        city: shippingSrc?.city || order?.shipping_address?.city,
                        state: shippingSrc?.state || order?.shipping_address?.state,
                        zipcode: shippingSrc?.postal_code || order?.shipping_address?.zipcode,
                        country: shippingSrc?.country || order?.shipping_address?.country,
                    },
                    extra: {
                        ...order.extra,
                        stripe_session_id: session.id,
                        stripe_payment_intent: sessionData.paymentIntent,
                        stripe_actual_fees: actualStripeFees,
                    },
                },
            });
            console.log(`updated:order:${order.documentId}:status:${order?.order_status}`);
        }
        catch (e) {
            console.error(`error:update:order`, e);
        }
    }
    if (!order) {
        return order;
    }
    // Decrement tracked stock and count amount_sold. Idempotent — the order
    // middleware shares the same `extra.inventory_decremented` claim, so a
    // purchase is applied exactly once no matter which path lands first.
    await (0, inventory_apply_1.applyOrderInventory)(strapi, order.documentId);
    // Schedule deferred fee retrieval if needed
    if (sessionData.paymentIntent && !actualStripeFees) {
        (0, stripe_fees_retriever_1.deferredFeeRetrieval)(order.documentId, sessionData.paymentIntent, isTest, 2000);
    }
    // Notify store of purchase
    if (order?.store?.documentId) {
        const storeUsers = order?.store?.users || [];
        const emails = new Set(storeUsers
            .filter((user) => user.confirmed)
            .map((user) => user.email));
        const storeSettingsEmail = order.store?.settings?.support_email ||
            order.store?.settings?.reply_to_email;
        if (storeSettingsEmail) {
            emails.add(storeSettingsEmail);
        }
        if (emails.size > 0) {
            await (0, notification_1.notifyStoreOfPurchase)({
                strapi,
                order,
                emails: Array.from(emails),
                store: order.store,
            });
        }
    }
    await (0, notification_1.sendOrderNotification)({ strapi, order, store: order.store });
    return order;
}
