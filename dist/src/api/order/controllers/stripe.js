"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * order stripe controller
 */
const stripe_1 = __importDefault(require("stripe"));
const inventory_1 = require("../../../services/inventory");
const receipt_url_1 = require("../../../services/receipt-url");
const order_1 = require("../services/order");
const stripeClient = new stripe_1.default(process.env.STRIPE_SECRET_KEY || '', {
    apiVersion: '2025-02-24.acacia',
});
const SHIPPING_EXTENSION_KEY = 'markket:api:basic-shipping-each';
function extractUsShippingPerUnit(shippingConfig, stateCode) {
    if (!shippingConfig || typeof shippingConfig !== 'object') {
        return 0;
    }
    const usRules = shippingConfig.US;
    if (typeof usRules === 'number') {
        return Number.isFinite(usRules) ? usRules : 0;
    }
    if (!usRules || typeof usRules !== 'object') {
        return 0;
    }
    const normalizedState = typeof stateCode === 'string' ? stateCode.trim().toUpperCase() : '';
    if (normalizedState) {
        for (const [regionKey, rateValue] of Object.entries(usRules)) {
            if (regionKey === 'default' || typeof rateValue !== 'number')
                continue;
            const stateList = regionKey
                .split(',')
                .map((s) => s.trim().toUpperCase())
                .filter(Boolean);
            if (stateList.includes(normalizedState)) {
                return Number.isFinite(rateValue) ? rateValue : 0;
            }
        }
    }
    const fallback = usRules.default;
    return typeof fallback === 'number' && Number.isFinite(fallback) ? fallback : 0;
}
function getExtensionConfig(extensions) {
    if (!Array.isArray(extensions)) {
        return null;
    }
    const match = extensions.find((ext) => ext?.key === SHIPPING_EXTENSION_KEY);
    return match?.config ?? null;
}
/**
 * Precedence:
 * 1. matchedPrice.extensions (where key === 'markket:api:basic-shipping-each')
 * 2. product.extensions
 * 3. store.extensions
 */
function resolveItemShippingConfig(item, store) {
    const product = item?.product && typeof item.product === 'object' ? item.product : null;
    const priceList = Array.isArray(product?.prices)
        ? product.prices
        : Array.isArray(product?.price)
            ? product.price
            : [];
    const matchedPrice = priceList.find((p) => (item?.stripe_price_id &&
        (p?.stripe_price_id === item.stripe_price_id ||
            p?.stripe_id === item.stripe_price_id)) ||
        (item?.price_id &&
            (String(p?.id) === String(item.price_id) ||
                p?.price_id === item.price_id ||
                p?.stripe_price_id === item.price_id ||
                p?.stripe_id === item.price_id)) ||
        (item?.price_key && p?.key === item.price_key)) ?? priceList[0];
    return (getExtensionConfig(matchedPrice?.extensions) ??
        getExtensionConfig(product?.extensions) ??
        getExtensionConfig(store?.extensions) ??
        null);
}
function buildPriceDataLineItem(item, order, quantity, unitDollars, currency) {
    const productObj = item?.product && typeof item.product === 'object' ? item.product : null;
    const itemName = item?.name ||
        productObj?.title ||
        productObj?.name ||
        'Order Item';
    return {
        quantity,
        price_data: {
            currency,
            unit_amount: Math.max(1, Math.round(unitDollars * 100)),
            product_data: {
                name: String(itemName),
            },
        },
    };
}
exports.default = ({ strapi }) => ({
    /**
     * POST /api/orders/:uuid/stripe-link
     * Loads order by uuid, calculates items + US shipping
     * (price.extensions > product.extensions > store.extensions), creates a Stripe
     * Checkout session, saves session_id onto the order, and returns { url, sessionId, orderUuid, documentId }.
     */
    async createLink(ctx) {
        try {
            const orderId = ctx.params?.uuid?.toString().trim();
            if (!orderId) {
                return ctx.badRequest('Missing order_id');
            }
            if (!process.env.STRIPE_SECRET_KEY) {
                return ctx.internalServerError('STRIPE_SECRET_KEY is not configured');
            }
            const populateConfig = {
                store: {
                    populate: ['settings', 'extensions'],
                },
                shipping_address: true,
                details: {
                    populate: {
                        product: {
                            populate: ['extensions', 'prices'],
                        },
                    },
                },
                payment_attempts: true,
            };
            const byUuid = await strapi.documents('api::order.order').findMany({
                filters: { uuid: { $eq: orderId } },
                populate: populateConfig,
                limit: 1,
            });
            let order = byUuid[0] ?? null;
            if (!order) {
                const byDocumentId = await strapi.documents('api::order.order').findMany({
                    filters: { documentId: { $eq: orderId } },
                    populate: populateConfig,
                    limit: 1,
                });
                order = byDocumentId[0] ?? null;
            }
            if (!order) {
                return ctx.notFound('Order not found');
            }
            let details = Array.isArray(order.details) ? order.details : [];
            if (details.length === 0) {
                return ctx.badRequest('Order has no items in details');
            }
            // Heal lines whose product relation wasn't saved when the order was created
            // (e.g. guest orders that only send stripe_price_id / stripe_product_id).
            if (details.some((item) => !item?.product)) {
                const resolved = await (0, order_1.resolveDetailsProductRelations)(strapi, details, details);
                if (Array.isArray(resolved)) {
                    details = resolved;
                    try {
                        await strapi.documents('api::order.order').update({
                            documentId: order.documentId,
                            data: { details: resolved },
                        });
                        order = { ...order, details: resolved };
                    }
                    catch (error) {
                        strapi.log.warn('[order.stripe.createLink] could not persist resolved product links', {
                            orderUuid: order.uuid,
                            error: error?.message,
                        });
                    }
                }
            }
            // Re-populate products on those lines so availability/shipping rules can read them.
            const unresolvedProductIds = details
                .map((item) => (typeof item?.product === 'string' ? item.product : null))
                .filter(Boolean);
            if (unresolvedProductIds.length > 0) {
                const products = await strapi.documents('api::product.product').findMany({
                    filters: { documentId: { $in: unresolvedProductIds } },
                    populate: ['extensions', 'prices'],
                });
                const byDocId = new Map(products.map((product) => [product.documentId, product]));
                details = details.map((item) => {
                    const docId = typeof item?.product === 'string' ? item.product : null;
                    const product = docId ? byDocId.get(docId) : null;
                    return product ? { ...item, product } : item;
                });
            }
            // Block checkout when stock, availability, or shipping rules fail.
            // `ui_message` is buyer-facing copy the UI can render directly.
            const availability = (0, inventory_1.checkAvailability)({
                items: details,
                shippingCountry: order.shipping_address?.country ?? null,
            });
            if (!availability.ok) {
                strapi.log.warn('[order.stripe.createLink] availability blocked', {
                    orderUuid: order.uuid,
                    issues: availability.issues.map((issue) => issue.code),
                });
                return ctx.badRequest('Failed to create checkout link', {
                    code: 'AVAILABILITY_CHECK_FAILED',
                    issues: availability.issues,
                });
            }
            const currency = (order.currency || 'usd').toLowerCase();
            const stateCode = order.shipping_address?.state ||
                order.shipping_address?.province;
            let shippingDollars = 0;
            const lineItems = [];
            for (const rawItem of details) {
                const item = rawItem;
                const quantity = Math.max(1, Number(item.quantity ?? 1) || 1);
                const shippingConfig = resolveItemShippingConfig(item, order.store);
                shippingDollars +=
                    extractUsShippingPerUnit(shippingConfig, stateCode) * quantity;
                const customAmount = item.custom_amount !== undefined && item.custom_amount !== null
                    ? Number(item.custom_amount)
                    : item.customAmount !== undefined && item.customAmount !== null
                        ? Number(item.customAmount)
                        : undefined;
                const unitPriceNum = item.unit_price !== undefined && item.unit_price !== null
                    ? Number(item.unit_price)
                    : item.total_price !== undefined && item.total_price !== null
                        ? Number(item.total_price) / quantity
                        : undefined;
                const stripePriceId = typeof item.stripe_price_id === 'string' && item.stripe_price_id.trim()
                    ? item.stripe_price_id.trim()
                    : typeof item.price_id === 'string' && item.price_id.trim()
                        ? item.price_id.trim()
                        : undefined;
                if (typeof customAmount === 'number' &&
                    Number.isFinite(customAmount) &&
                    customAmount > 0) {
                    lineItems.push(buildPriceDataLineItem(item, order, quantity, customAmount, currency));
                }
                else if (typeof unitPriceNum === 'number' &&
                    Number.isFinite(unitPriceNum) &&
                    unitPriceNum > 0) {
                    lineItems.push(buildPriceDataLineItem(item, order, quantity, unitPriceNum, currency));
                }
                else if (stripePriceId && stripePriceId.startsWith('price_')) {
                    lineItems.push({
                        price: stripePriceId,
                        quantity,
                    });
                }
                else {
                    return ctx.badRequest('Each item in details must have a valid unit_price, total_price, custom_amount, or stripe_price_id');
                }
            }
            if (shippingDollars > 0) {
                lineItems.push({
                    quantity: 1,
                    price_data: {
                        currency,
                        unit_amount: Math.round(shippingDollars * 100),
                        product_data: {
                            name: stateCode
                                ? `US Shipping (${String(stateCode).toUpperCase()})`
                                : 'US Shipping',
                        },
                    },
                });
            }
            const store = order.store;
            const baseUrl = (ctx.request?.body?.redirect_to_url ||
                (store?.slug ? `https://markket.place/${store.slug}` : 'https://markket.place')).replace(/\/$/, '');
            console.log(`markket:order:stripe:_link_for_store:${baseUrl}`, { store });
            const successUrl = (0, receipt_url_1.buildReceiptUrl)({
                storeDomain: ctx.request?.body?.redirect_to_url ? baseUrl : null,
                storeSlug: ctx.request?.body?.redirect_to_url ? null : store?.slug,
                orderUuid: order.uuid,
            });
            const cancelUrl = `${baseUrl}/checkout?order_id=${encodeURIComponent(order.uuid)}&canceled=1`;
            let session;
            try {
                session = await stripeClient.checkout.sessions.create({
                    mode: order.billing_type === 'recurring' ? 'subscription' : 'payment',
                    line_items: lineItems,
                    success_url: successUrl,
                    cancel_url: cancelUrl,
                    metadata: {
                        orderDocumentId: order.documentId,
                        orderUuid: order.uuid,
                        storeId: store?.documentId || '',
                    },
                });
            }
            catch (stripeErr) {
                // If a price_ ID wasn't found in this Stripe mode/account, retry using unit_price/total_price/order.amount
                const fallbackUnitDollars = Number(order.amount ?? 0) > 0
                    ? Number(order.amount) /
                        Math.max(1, details.reduce((sum, d) => sum + Math.max(1, Number(d?.quantity ?? 1) || 1), 0))
                    : 0;
                if (fallbackUnitDollars > 0) {
                    const fallbackItems = details.map((rawItem) => {
                        const qty = Math.max(1, Number(rawItem?.quantity ?? 1) || 1);
                        const perUnit = rawItem?.unit_price && Number(rawItem.unit_price) > 0
                            ? Number(rawItem.unit_price)
                            : rawItem?.total_price && Number(rawItem.total_price) > 0
                                ? Number(rawItem.total_price) / qty
                                : fallbackUnitDollars;
                        return buildPriceDataLineItem(rawItem, order, qty, perUnit, currency);
                    });
                    if (shippingDollars > 0) {
                        fallbackItems.push({
                            quantity: 1,
                            price_data: {
                                currency,
                                unit_amount: Math.round(shippingDollars * 100),
                                product_data: {
                                    name: stateCode
                                        ? `US Shipping (${String(stateCode).toUpperCase()})`
                                        : 'US Shipping',
                                },
                            },
                        });
                    }
                    strapi.log.warn('[order.stripe.createLink] Retrying with price_data after Stripe error:', stripeErr?.message);
                    session = await stripeClient.checkout.sessions.create({
                        mode: order.billing_type === 'recurring' ? 'subscription' : 'payment',
                        line_items: fallbackItems,
                        success_url: successUrl,
                        cancel_url: cancelUrl,
                        metadata: {
                            orderDocumentId: order.documentId,
                            orderUuid: order.uuid,
                            storeId: store?.documentId || '',
                        },
                    });
                }
                else {
                    throw stripeErr;
                }
            }
            const existingAttempts = Array.isArray(order.payment_attempts)
                ? order.payment_attempts
                : [];
            await strapi.documents('api::order.order').update({
                documentId: order.documentId,
                data: {
                    stripe_payment_id: session.id,
                    order_status: order.order_status === 'open' ? 'pending' : order.order_status,
                    payment_attempts: [
                        ...existingAttempts,
                        {
                            session_id: session.id,
                            status: 'created',
                            amount: Number(order.amount ?? 0),
                            currency: order.currency || 'USD',
                        },
                    ],
                },
            });
            ctx.status = 200;
            return {
                url: session.url,
                sessionId: session.id,
                orderUuid: order.uuid,
                documentId: order.documentId,
            };
        }
        catch (error) {
            strapi.log.error('[order.stripe.createLink] failed:', {
                message: error?.message,
                type: error?.type,
                code: error?.code,
                param: error?.param,
                details: error?.details,
            });
            return ctx.badRequest(error?.message || 'Failed to create Stripe checkout link');
        }
    },
});
