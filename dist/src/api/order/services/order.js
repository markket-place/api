"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildOrderWidgetExtensions = buildOrderWidgetExtensions;
exports.resolveDetailsProductRelations = resolveDetailsProductRelations;
exports.buildOrderDownloads = buildOrderDownloads;
/**
 * order service
 */
const strapi_1 = require("@strapi/strapi");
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
function normalizeExtensionKeySegment(value, fallback) {
    const normalized = String(value ?? '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return normalized || fallback;
}
function translateProductWidgetsToExtensions(product) {
    if (!product || typeof product !== 'object') {
        return [];
    }
    const widgets = Array.isArray(product.widgets) ? product.widgets : [];
    const productRef = normalizeExtensionKeySegment(product.documentId ?? product.id, 'unknown');
    return widgets
        .filter((w) => w && w.is_active !== false)
        .map((w, idx) => {
        const slug = typeof w.slug === 'string' && w.slug.trim() ? w.slug.trim() : `widget-${idx}`;
        return {
            key: `widget:${productRef}:${normalizeExtensionKeySegment(slug, `widget-${idx}`)}`,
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
async function findProductWithWidgets(strapi, item) {
    const productObj = item?.product && typeof item.product === 'object' ? item.product : null;
    const productIdOrDocId = productObj?.documentId ??
        productObj?.id ??
        (typeof item?.product === 'string' || typeof item?.product === 'number'
            ? item.product
            : null);
    if (productObj && Array.isArray(productObj.widgets)) {
        return productObj;
    }
    const populate = { widgets: { populate: ['media'] } };
    if (productIdOrDocId !== null && productIdOrDocId !== undefined) {
        const references = typeof productIdOrDocId === 'string'
            ? [
                { documentId: { $eq: productIdOrDocId } },
                ...(Number.isSafeInteger(Number(productIdOrDocId)) && Number(productIdOrDocId) > 0
                    ? [{ id: { $eq: Number(productIdOrDocId) } }]
                    : []),
            ]
            : [{ id: { $eq: productIdOrDocId } }];
        for (const reference of references) {
            const matches = await strapi.documents('api::product.product').findMany({
                filters: reference,
                populate,
                limit: 1,
            });
            if (matches?.[0])
                return matches[0];
        }
    }
    const stripePriceId = String(item?.stripe_price_id || item?.price_id || item?.price?.id || '').trim();
    if (stripePriceId) {
        const byPrice = await strapi.documents('api::product.product').findMany({
            filters: { prices: { stripe_id: { $eq: stripePriceId } } },
            populate,
            limit: 1,
        });
        if (byPrice?.[0])
            return byPrice[0];
    }
    const stripeProductId = String(item?.stripe_product_id ||
        (typeof item?.price?.product === 'string' ? item.price.product : item?.price?.product?.id) ||
        '').trim();
    if (stripeProductId) {
        const bySku = await strapi.documents('api::product.product').findMany({
            filters: { sku: { $eq: stripeProductId } },
            populate,
            limit: 1,
        });
        if (bySku?.[0])
            return bySku[0];
    }
    return null;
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
    for (const item of orderDetails || []) {
        const productObj = await findProductWithWidgets(strapi, item);
        if (!productObj)
            continue;
        const dedupeKey = String(productObj.documentId ?? productObj.id ?? '');
        if (dedupeKey && seenProductKeys.has(dedupeKey))
            continue;
        if (dedupeKey)
            seenProductKeys.add(dedupeKey);
        widgetExtensions.push(...translateProductWidgetsToExtensions(productObj));
    }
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
 * Find a product by any identifier the client may send on an order line:
 * product documentId / id, `stripe_price_id` (prices.stripe_id), `stripe_product_id` (product.sku).
 */
async function findProductForDetail(strapi, item, rawItem) {
    const refs = [
        item?.product,
        rawItem?.product,
        rawItem?.product_document_id,
        rawItem?.productDocumentId,
        rawItem?.productId,
        rawItem?.product_id,
    ];
    for (const candidate of refs) {
        if (!candidate)
            continue;
        let refValue;
        if (typeof candidate === 'string' || typeof candidate === 'number') {
            refValue = candidate;
        }
        else if (typeof candidate === 'object') {
            const firstConnect = Array.isArray(candidate.connect)
                ? candidate.connect[0]
                : candidate.connect;
            refValue =
                candidate.documentId ??
                    candidate.id ??
                    firstConnect?.documentId ??
                    firstConnect?.id;
        }
        if (!refValue)
            continue;
        const numericId = Number(refValue);
        const productRecord = await strapi.documents('api::product.product').findMany({
            filters: {
                $or: [
                    { documentId: { $eq: String(refValue) } },
                    ...(Number.isInteger(numericId) && numericId > 0 ? [{ id: { $eq: numericId } }] : []),
                ],
            },
            fields: ['documentId'],
            limit: 1,
        });
        if (productRecord?.[0]?.documentId) {
            return productRecord[0];
        }
    }
    const stripePriceId = String(item?.stripe_price_id || rawItem?.stripe_price_id || item?.price_id || rawItem?.price_id || '').trim();
    if (stripePriceId) {
        const byPrice = await strapi.documents('api::product.product').findMany({
            filters: { prices: { stripe_id: { $eq: stripePriceId } } },
            fields: ['documentId'],
            limit: 1,
        });
        if (byPrice?.[0]?.documentId) {
            return byPrice[0];
        }
    }
    const stripeProductId = String(item?.stripe_product_id || rawItem?.stripe_product_id || '').trim();
    if (stripeProductId) {
        const bySku = await strapi.documents('api::product.product').findMany({
            filters: { sku: { $eq: stripeProductId } },
            fields: ['documentId'],
            limit: 1,
        });
        if (bySku?.[0]?.documentId) {
            return bySku[0];
        }
    }
    return null;
}
async function resolveDetailsProductRelations(strapi, sanitizedDetails, rawDetails) {
    if (!Array.isArray(sanitizedDetails)) {
        return sanitizedDetails;
    }
    const rawList = Array.isArray(rawDetails) ? rawDetails : [];
    return Promise.all(sanitizedDetails.map(async (item, index) => {
        if (!item || typeof item !== 'object') {
            return item;
        }
        const rawItem = rawList[index] && typeof rawList[index] === 'object'
            ? rawList[index]
            : {};
        const product = await findProductForDetail(strapi, item, rawItem);
        if (!product?.documentId) {
            return item;
        }
        return {
            ...item,
            product: product.documentId,
        };
    }));
}
/**
 * Buyer-facing download/link list derived from `order.extensions` (product widgets).
 * Exposed on `GET /api/orders/:uuid` without leaking raw extension config.
 */
function buildOrderDownloads(extensions) {
    const list = Array.isArray(extensions) ? extensions : [];
    const downloads = [];
    const seen = new Set();
    const add = (entry) => {
        const key = `${entry.url}|${entry.name}`;
        if (seen.has(key))
            return;
        seen.add(key);
        downloads.push(entry);
    };
    for (const ext of list) {
        if (!ext || ext?.config?.is_active === false)
            continue;
        const cfg = ext.config || {};
        if (cfg.source !== 'product.widget' && !String(ext.key || '').startsWith('widget:'))
            continue;
        const widgetSlug = typeof cfg.slug === 'string' ? cfg.slug : null;
        const productDocId = typeof cfg.productDocumentId === 'string' ? cfg.productDocumentId : null;
        const media = Array.isArray(cfg.media) ? cfg.media : cfg.media ? [cfg.media] : [];
        for (const file of media) {
            if (!file || typeof file.url !== 'string' || !file.url.trim())
                continue;
            const fallbackName = file.url.split('?')[0].split('/').pop() || 'download';
            add({
                name: String(file.name || file.alternativeText || fallbackName),
                url: file.url,
                mime: typeof file.mime === 'string' ? file.mime : null,
                kind: 'file',
                widget: widgetSlug,
                product_document_id: productDocId,
            });
        }
        const rawItems = Array.isArray(cfg.items)
            ? cfg.items
            : cfg.items && typeof cfg.items === 'object'
                ? Object.values(cfg.items)
                : [];
        for (const item of rawItems) {
            if (!item || typeof item !== 'object')
                continue;
            const url = item.url || item.href || item.link;
            if (typeof url !== 'string' || !url.trim())
                continue;
            add({
                name: String(item.label || item.title || item.name || 'Open link'),
                url,
                mime: null,
                kind: 'link',
                widget: widgetSlug,
                product_document_id: productDocId,
            });
        }
    }
    return downloads;
}
exports.default = strapi_1.factories.createCoreService('api::order.order', ({ strapi }) => ({
    async backfillExtensions(documentId, dryRun = false) {
        const order = await strapi.documents('api::order.order').findOne({
            documentId,
            populate: ['details', 'details.product', 'extensions'],
        });
        if (!order)
            return { skipped: true, reason: 'not_found' };
        const details = Array.isArray(order.details) ? order.details : [];
        if (details.length === 0)
            return { skipped: true, reason: 'no_details' };
        const resolvedDetails = await resolveDetailsProductRelations(strapi, details, details);
        const extensions = await buildOrderWidgetExtensions(strapi, resolvedDetails, order.extensions);
        const before = JSON.stringify(order.extensions || []);
        const after = JSON.stringify(extensions || []);
        if (before === after)
            return { skipped: true, reason: 'unchanged' };
        if (!dryRun) {
            await strapi.documents('api::order.order').update({
                documentId: order.documentId,
                data: { extensions },
            });
        }
        return { skipped: false, extensions };
    },
}));
