"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerStoreVisibilityMiddleware = registerStoreVisibilityMiddleware;
const dashboard_1 = require("../api/store/services/dashboard");
const VISIBILITY_CONTENT_UIDS = new Set([
    'api::article.article',
    'api::page.page',
    'api::product.product',
    'api::event.event',
]);
async function resolveStoreIds(strapi, uid, documentId, result) {
    const ids = new Set();
    const collect = (rel) => {
        if (Array.isArray(rel)) {
            rel.forEach((s) => { if (s?.documentId)
                ids.add(s.documentId); });
        }
        else if (rel?.documentId) {
            ids.add(rel.documentId);
        }
    };
    collect(result?.stores ?? result?.store);
    if (ids.size === 0 && documentId) {
        try {
            const doc = await strapi.documents(uid).findOne({
                documentId,
                populate: ['stores', 'store'],
                fields: ['id'],
            });
            collect(doc?.stores ?? doc?.store);
        }
        catch {
            // document may already be deleted; that's fine
        }
    }
    return Array.from(ids);
}
const pendingRefresh = new Set();
function scheduleVisibilityRefresh(storeIds) {
    const fresh = storeIds.filter(id => !pendingRefresh.has(id));
    if (!fresh.length)
        return;
    fresh.forEach(id => pendingRefresh.add(id));
    setImmediate(async () => {
        for (const storeId of fresh) {
            try {
                await (0, dashboard_1.getVisibilityFlags)(storeId);
            }
            catch (err) {
                console.warn('[visibility.refresh] failed', { storeId, message: err?.message });
            }
            finally {
                pendingRefresh.delete(storeId);
            }
        }
    });
}
function registerStoreVisibilityMiddleware({ strapi }) {
    strapi.documents.use(async (context, next) => {
        if (!VISIBILITY_CONTENT_UIDS.has(context.uid)) {
            return next();
        }
        let preDeleteStoreIds = [];
        if (context.action === 'delete' && context.params?.documentId) {
            preDeleteStoreIds = await resolveStoreIds(strapi, context.uid, context.params.documentId, null);
        }
        const result = await next();
        if (['create', 'update', 'publish', 'unpublish'].includes(context.action)) {
            const storeIds = await resolveStoreIds(strapi, context.uid, result?.documentId, result);
            scheduleVisibilityRefresh(storeIds);
        }
        else if (context.action === 'delete' && preDeleteStoreIds.length) {
            scheduleVisibilityRefresh(preDeleteStoreIds);
        }
        return result;
    });
}
