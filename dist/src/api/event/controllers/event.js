"use strict";
/**
 * event controller
 */
Object.defineProperty(exports, "__esModule", { value: true });
const strapi_1 = require("@strapi/strapi");
const stripe_sync_1 = require("../../../services/stripe-sync");
const api_auth_1 = require("../../../services/api-auth");
const related_content_1 = require("../../../services/related-content");
exports.default = strapi_1.factories.createCoreController('api::event.event', ({ strapi }) => ({
    /**
     * Override find to exclude extensions from client responses
     */
    async find(ctx) {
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
    async findOne(ctx) {
        const { data, meta } = await super.findOne(ctx);
        if (data) {
            const { extensions, ...rest } = data;
            return { data: rest, meta };
        }
        return { data, meta };
    },
    async related(ctx) {
        return (0, related_content_1.getRelatedContent)(strapi, ctx, 'event');
    },
    async stripeSync(ctx) {
        const user = (0, api_auth_1.requireUser)(ctx);
        if (!user) {
            return;
        }
        const { documentId } = ctx.params;
        if (!documentId) {
            ctx.status = 400;
            ctx.body = { error: 'Missing documentId' };
            return;
        }
        const event = await strapi.documents('api::event.event').findOne({
            documentId,
            populate: ['prices', 'thumbail', 'slides', 'stores', 'stores.users', 'stores.admin_users']
        });
        if (!event) {
            ctx.status = 404;
            ctx.body = { error: 'Event not found' };
            return;
        }
        const userIdNum = Number(user.id);
        const hasStoreAccess = Array.isArray(event.stores)
            ? event.stores.some((store) => {
                const isStoreUser = Array.isArray(store?.users)
                    ? store.users.some((item) => Number(item?.id) === userIdNum)
                    : false;
                const isAdminUser = Array.isArray(store?.admin_users)
                    ? store.admin_users.some((item) => Number(item?.id) === userIdNum)
                    : false;
                return isStoreUser || isAdminUser;
            })
            : false;
        if (!hasStoreAccess) {
            ctx.status = 403;
            ctx.body = { error: 'Resource unavailable' };
            return;
        }
        try {
            const syncResult = await (0, stripe_sync_1.syncProductWithStripe)(event, {
                strapi,
                ctx,
                action: 'update',
                contentTypeUid: 'api::event.event',
                stripeProductField: 'stripe_product_id',
            });
            ctx.body = {
                success: true,
                message: 'Stripe sync completed.',
                result: syncResult,
            };
        }
        catch (error) {
            console.error('[event.controller][stripeSync] syncProductWithStripe failed', { documentId, message: error?.message });
            ctx.status = 500;
            ctx.body = {
                error: 'Stripe sync failed',
                details: process.env.NODE_ENV === 'development' ? (error?.message || String(error)) : undefined
            };
        }
    },
}));
