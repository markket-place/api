"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRelatedContent = getRelatedContent;
const RELATED_CONTENT_CONFIG = {
    article: {
        uid: 'api::article.article',
        storeField: 'store',
        storeRelationType: 'one',
        populate: ['category', 'cover', 'seo', 'seo.socialImage', 'store', 'store.referred', 'store.referred_by_store'],
        hasCategory: true,
        hasActiveFlag: false,
    },
    event: {
        uid: 'api::event.event',
        storeField: 'stores',
        storeRelationType: 'many',
        populate: ['category', 'thumbnail', 'slides', 'seo', 'seo.socialImage', 'stores', 'stores.referred', 'stores.referred_by_store'],
        hasCategory: true,
        hasActiveFlag: true,
    },
    page: {
        uid: 'api::page.page',
        storeField: 'store',
        storeRelationType: 'one',
        populate: ['seo', 'seo.socialImage', 'albums', 'albums.cover', 'albums.media', 'store', 'store.referred', 'store.referred_by_store'],
        hasCategory: false,
        hasActiveFlag: true,
    },
    product: {
        uid: 'api::product.product',
        storeField: 'stores',
        storeRelationType: 'many',
        populate: ['category', 'thumbnail', 'slides', 'seo', 'seo.socialImage', 'stores', 'stores.referred', 'stores.referred_by_store'],
        hasCategory: true,
        hasActiveFlag: true,
    },
};
function getStores(item, config) {
    const related = item?.[config.storeField];
    if (config.storeRelationType === 'many') {
        return Array.isArray(related) ? related : [];
    }
    return related ? [related] : [];
}
function getReferralStoreIds(stores, excludedStoreIds) {
    const referralIds = new Set();
    for (const store of stores) {
        const referredStores = Array.isArray(store?.referred) ? store.referred : [];
        const inboundStore = store?.referred_by_store ? [store.referred_by_store] : [];
        for (const relatedStore of [...referredStores, ...inboundStore]) {
            const documentId = relatedStore?.documentId;
            if (documentId && relatedStore.is_active !== false && !excludedStoreIds.has(documentId)) {
                referralIds.add(documentId);
            }
        }
    }
    return referralIds;
}
function getItemStoreIds(item, config) {
    return new Set(getStores(item, config).map(store => store?.documentId).filter(Boolean));
}
function hasMedia(item, type) {
    if (item?.thumbnail || item?.cover || item?.seo?.socialImage) {
        return true;
    }
    if (Array.isArray(item?.slides) && item.slides.length > 0) {
        return true;
    }
    return type === 'page'
        && Array.isArray(item?.albums)
        && item.albums.some((album) => album?.cover || album?.media?.length);
}
function getTextSize(value) {
    if (typeof value === 'string') {
        return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().length;
    }
    if (Array.isArray(value)) {
        return value.reduce((total, item) => total + getTextSize(item), 0);
    }
    if (value && typeof value === 'object') {
        return Object.values(value).reduce((total, item) => total + getTextSize(item), 0);
    }
    return 0;
}
function getQualityScore(item, type) {
    const textSize = getTextSize(item?.description) + getTextSize(item?.content);
    const seoHasText = Boolean(item?.seo?.metaTitle || item?.seo?.metaDescription);
    return (hasMedia(item, type) ? 4 : 0)
        + (textSize >= 120 ? 2 : 0)
        + (textSize >= 400 ? 1 : 0)
        + (seoHasText ? 1 : 0);
}
function compareRelatedItems(left, right, type, sourceStoreIds, referralStoreIds, preferredCategoryId) {
    const leftStores = getItemStoreIds(left, RELATED_CONTENT_CONFIG[type]);
    const rightStores = getItemStoreIds(right, RELATED_CONTENT_CONFIG[type]);
    const leftSameStore = Array.from(leftStores).some(id => sourceStoreIds.has(id));
    const rightSameStore = Array.from(rightStores).some(id => sourceStoreIds.has(id));
    if (leftSameStore !== rightSameStore)
        return leftSameStore ? -1 : 1;
    const leftCategoryMatch = Boolean(preferredCategoryId && left?.category?.documentId === preferredCategoryId);
    const rightCategoryMatch = Boolean(preferredCategoryId && right?.category?.documentId === preferredCategoryId);
    if (leftCategoryMatch !== rightCategoryMatch)
        return leftCategoryMatch ? -1 : 1;
    const leftReferral = Array.from(leftStores).some(id => referralStoreIds.has(id));
    const rightReferral = Array.from(rightStores).some(id => referralStoreIds.has(id));
    if (leftReferral !== rightReferral)
        return leftReferral ? -1 : 1;
    const qualityDifference = getQualityScore(right, type) - getQualityScore(left, type);
    if (qualityDifference !== 0)
        return qualityDifference;
    const updateDifference = new Date(right?.updatedAt || 0).getTime() - new Date(left?.updatedAt || 0).getTime();
    if (updateDifference !== 0)
        return updateDifference;
    return String(left?.documentId || '').localeCompare(String(right?.documentId || ''));
}
function readQueryString(value) {
    if (typeof value !== 'string')
        return null;
    const trimmed = value.trim();
    return trimmed && trimmed.length <= 128 ? trimmed : null;
}
function sanitizeRelatedItem(item, type) {
    const safeItem = { ...item };
    delete safeItem.extensions;
    delete safeItem.widgets;
    delete safeItem.creator;
    if (type === 'product') {
        safeItem.stores = Array.isArray(item.stores) ? item.stores.map(sanitizeStoreReference) : [];
    }
    else if (type === 'event') {
        safeItem.stores = Array.isArray(item.stores) ? item.stores.map(sanitizeStoreReference) : [];
    }
    else if (item.store) {
        safeItem.store = sanitizeStoreReference(item.store);
    }
    if (type === 'product' || type === 'event')
        delete safeItem.store;
    else
        delete safeItem.stores;
    return safeItem;
}
function sanitizeStoreReference(store) {
    if (!store)
        return null;
    return {
        documentId: store.documentId,
        slug: store.slug,
        title: store.title,
    };
}
async function getRelatedContent(strapi, ctx, type) {
    const config = RELATED_CONTENT_CONFIG[type];
    const documentId = readQueryString(ctx.params?.documentId);
    if (!documentId) {
        return ctx.badRequest('A valid documentId is required.');
    }
    const rawLimit = ctx.query?.limit;
    if (rawLimit !== undefined && typeof rawLimit !== 'string') {
        return ctx.badRequest('limit must be an integer from 1 to 50.');
    }
    const limit = rawLimit === undefined ? 12 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
        return ctx.badRequest('limit must be an integer from 1 to 50.');
    }
    const storeFilter = ctx.query?.storeDocumentId === undefined
        ? null
        : readQueryString(ctx.query.storeDocumentId);
    if (ctx.query?.storeDocumentId !== undefined && !storeFilter) {
        return ctx.badRequest('storeDocumentId must be a non-empty document ID.');
    }
    const requestedCategoryId = ctx.query?.categoryDocumentId === undefined
        ? null
        : readQueryString(ctx.query.categoryDocumentId);
    if (ctx.query?.categoryDocumentId !== undefined && !requestedCategoryId) {
        return ctx.badRequest('categoryDocumentId must be a non-empty document ID.');
    }
    if (requestedCategoryId && !config.hasCategory) {
        return ctx.badRequest('This content type does not support category filtering.');
    }
    const rawIncludeReferrals = ctx.query?.includeReferralStores;
    if (rawIncludeReferrals !== undefined && rawIncludeReferrals !== 'true' && rawIncludeReferrals !== 'false') {
        return ctx.badRequest('includeReferralStores must be true or false.');
    }
    const includeReferralStores = rawIncludeReferrals === 'true';
    try {
        const documents = strapi.documents(config.uid);
        const source = await documents.findOne({
            documentId,
            status: 'published',
            populate: config.populate,
        });
        if (!source || source.is_active === false) {
            return ctx.notFound('Content not found.');
        }
        const sourceStores = getStores(source, config);
        const sourceStoreIds = new Set(sourceStores.map(store => store?.documentId).filter(Boolean));
        const referralStoreIds = includeReferralStores
            ? getReferralStoreIds(sourceStores, sourceStoreIds)
            : new Set();
        const selectedStoreIds = storeFilter
            ? new Set([storeFilter])
            : new Set([...sourceStoreIds, ...referralStoreIds]);
        if (!selectedStoreIds.size) {
            return ctx.send({ data: [], meta: { limit, total: 0, candidateWindow: 200 } });
        }
        const storeClauses = Array.from(selectedStoreIds).map(id => ({
            [config.storeField]: { documentId: { $eq: id } },
        }));
        const filters = [
            { documentId: { $ne: source.documentId } },
            { $or: storeClauses },
        ];
        if (config.hasActiveFlag) {
            filters.push({
                $or: [
                    { is_active: { $eq: true } },
                    { is_active: { $null: true } },
                ],
            });
        }
        if (requestedCategoryId) {
            if (!config.hasCategory) {
                return ctx.badRequest('This content type does not support category filtering.');
            }
            filters.push({ category: { documentId: { $eq: requestedCategoryId } } });
        }
        const candidateQuery = {
            filters: { $and: filters },
            status: 'published',
        };
        const [candidates, total] = await Promise.all([
            documents.findMany({
                ...candidateQuery,
                populate: config.populate,
                sort: ['updatedAt:desc'],
                limit: 200,
            }),
            documents.count(candidateQuery),
        ]);
        const preferredCategoryId = requestedCategoryId
            || (config.hasCategory ? source.category?.documentId || null : null);
        const ranked = (candidates || []).sort((left, right) => compareRelatedItems(left, right, type, storeFilter ? new Set([storeFilter]) : sourceStoreIds, referralStoreIds, preferredCategoryId));
        return ctx.send({
            data: ranked.slice(0, limit).map((item) => sanitizeRelatedItem(item, type)),
            meta: {
                limit,
                total,
                candidateWindow: 200,
            },
        });
    }
    catch (error) {
        console.error(`[RELATED_CONTENT] ${type} lookup failed:`, error?.message);
        return ctx.internalServerError('Unable to fetch related content.');
    }
}
