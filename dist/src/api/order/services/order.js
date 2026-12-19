"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveDetailsProductRelations = resolveDetailsProductRelations;
/**
 * order service
 */
const strapi_1 = require("@strapi/strapi");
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
exports.default = strapi_1.factories.createCoreService('api::order.order');
