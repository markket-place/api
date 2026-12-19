"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * store service
 */
const strapi_1 = require("@strapi/strapi");
const dashboard_1 = require("./dashboard");
exports.default = strapi_1.factories.createCoreService('api::store.store', ({ strapi }) => ({
    /** Recompute and persist store_meta visibility flags for a store. */
    async recomputeVisibility(storeId, accessContext, options = { force: true }) {
        return (0, dashboard_1.getVisibilityFlags)(storeId, accessContext, options);
    },
}));
