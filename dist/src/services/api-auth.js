"use strict";
/**
 * Shared API auth/access helpers for protected actor-scoped endpoints.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ERRORS = void 0;
exports.requireUser = requireUser;
exports.checkStoreAccess = checkStoreAccess;
exports.sanitizeStore = sanitizeStore;
const RESOURCE_UNAVAILABLE_MESSAGE = 'Resource unavailable';
function requireUser(ctx) {
    const user = ctx.state?.user;
    if (!user?.id) {
        ctx.unauthorized('Authentication required');
        return null;
    }
    return user;
}
async function findStoreByRef(strapi, ref) {
    const normalizedRef = String(ref || '').trim();
    if (!normalizedRef) {
        return null;
    }
    const byDocumentId = await strapi.documents('api::store.store').findOne({
        documentId: normalizedRef,
        populate: ['settings', 'users', 'admin_users', 'owner', 'urls', 'seo', 'seo.socialImage'],
    });
    if (byDocumentId) {
        return byDocumentId;
    }
    const bySlug = await strapi.documents('api::store.store').findMany({
        filters: { slug: normalizedRef },
        populate: ['settings', 'users', 'admin_users', 'owner', 'urls', 'seo', 'seo.socialImage'],
        limit: 1,
    });
    return bySlug && bySlug.length > 0 ? bySlug[0] : null;
}
async function checkStoreAccess(strapi, userId, storeRef) {
    const store = await findStoreByRef(strapi, storeRef);
    if (!store) {
        return { hasAccess: false, store: null, isAdmin: false, membership: null, isOwner: false };
    }
    const userIdNum = Number(userId);
    const userIdStr = String(userId);
    const storeMemberships = await strapi.documents('api::store-membership.store-membership').findMany({
        filters: {
            store: { documentId: store.documentId },
            user: { id: userIdNum },
            membership_status: 'active',
        },
        limit: 1,
    });
    const membership = storeMemberships?.[0] || null;
    const isStoreUser = Array.isArray(store.users)
        ? store.users.some((user) => Number(user?.id) === userIdNum)
        : false;
    const isAdminUser = Array.isArray(store.admin_users)
        ? store.admin_users.some((admin) => String(admin?.id) === userIdStr)
        : false;
    const isOwner = Number(store.owner?.id) === userIdNum || membership?.role === 'owner';
    return {
        hasAccess: Boolean(membership) || isStoreUser || isAdminUser,
        store,
        isAdmin: isAdminUser,
        membership,
        isOwner,
    };
}
function sanitizeStore(store) {
    if (!store) {
        return null;
    }
    const { users, admin_users, memberships, extensions, ...rest } = store;
    return rest;
}
exports.ERRORS = {
    RESOURCE_UNAVAILABLE_MESSAGE,
    STORE_NOT_FOUND: RESOURCE_UNAVAILABLE_MESSAGE,
};
