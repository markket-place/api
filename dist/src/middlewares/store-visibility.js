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
        if (context.uid === 'api::store.store' && context.action === 'update') {
            const result = await next();
            const storeId = result?.documentId || context.params?.documentId;
            if (storeId) {
                scheduleVisibilityRefresh([storeId]);
            }
            return result;
        }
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
            // Force the cached store_meta row to expire so the next read recomputes
            await Promise.all(storeIds.map(async (storeId) => {
                try {
                    const metas = await strapi.documents('api::store-meta.store-meta').findMany({
                        filters: { store: { documentId: storeId } },
                        limit: 1,
                    });
                    const meta = metas?.[0];
                    if (meta?.summary?.generated_at) {
                        await strapi.documents('api::store-meta.store-meta').update({
                            documentId: meta.documentId,
                            data: { summary: { ...meta.summary, generated_at: new Date(0).toISOString() } },
                        });
                    }
                }
                catch (err) {
                    console.warn('[visibility.invalidate] failed', { storeId, message: err?.message });
                }
            }));
            scheduleVisibilityRefresh(storeIds);
        }
        else if (context.action === 'delete' && preDeleteStoreIds.length) {
            scheduleVisibilityRefresh(preDeleteStoreIds);
        }
        return result;
    });
}
