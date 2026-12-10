"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveDetailsProductRelations = resolveDetailsProductRelations;
/**
 * order service
 */
const strapi_1 = require("@strapi/strapi");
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
        const candidate = item.product ??
            rawItem.product ??
            rawItem.product_documentId ??
            rawItem.productDocumentId ??
            rawItem.productId ??
            rawItem.product_id;
        if (!candidate) {
            return item;
        }
        let refValue;
        if (typeof candidate === 'string' || typeof candidate === 'number') {
            refValue = candidate;
        }
        else if (typeof candidate === 'object') {
            const obj = candidate;
            const firstConnect = Array.isArray(obj.connect)
                ? obj.connect[0]
                : obj.connect;
            refValue =
                obj.documentId ??
                    obj.id ??
                    firstConnect?.documentId ??
                    firstConnect?.id;
        }
        if (!refValue) {
            return item;
        }
        const numericId = Number(refValue);
        const productRecord = await strapi.db
            .query('api::product.product')
            .findOne({
            where: {
                $or: [
                    { documentId: String(refValue) },
                    ...(Number.isInteger(numericId) && numericId > 0
                        ? [{ id: numericId }]
                        : []),
                ],
            },
            select: ['id', 'documentId'],
        });
        if (!productRecord?.documentId) {
            return item;
        }
        return {
            ...item,
            product: productRecord.documentId,
        };
    }));
}
exports.default = strapi_1.factories.createCoreService('api::order.order');
