"use strict";
/**
 * Store Dashboard Routes
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    routes: [
        {
            method: 'GET',
            path: '/stores/:id/dashboard',
            handler: 'store.getDashboard',
            config: {
                policies: [], // Auth checked in controller
                middlewares: [],
            },
        },
        {
            method: 'GET',
            path: '/stores/:id/content-counts',
            handler: 'store.getContentCounts',
            config: {
                auth: false, // Public - for homepage rendering
                policies: [],
                middlewares: [],
            },
        },
        {
            method: 'GET',
            path: '/stores/:id/sales-summary',
            handler: 'store.getSalesSummary',
            config: {
                policies: [], // Auth checked in controller
                middlewares: [],
            },
        },
        {
            method: 'GET',
            path: '/stores/:id/recent-orders',
            handler: 'store.getRecentOrders',
            config: {
                policies: [], // Auth checked in controller
                middlewares: [],
            },
        },
        {
            method: 'GET',
            path: '/stores/:id/stripe-status',
            handler: 'store.getStripeStatus',
            config: {
                auth: false, // Public - for storefront UI badges
                policies: [],
                middlewares: [],
            },
        },
        {
            method: 'GET',
            path: '/stores/:id/activity',
            handler: 'store.getRecentActivity',
            config: {},
        },
        {
            method: 'GET',
            path: '/stores/:id/quick-stats',
            handler: 'store.getQuickStats',
            config: {
                auth: false, // Public - for homepage hero rendering
                policies: [],
                middlewares: [],
            },
        },
        {
            method: 'GET',
            path: '/stores/:id/visibility',
            handler: 'store.getVisibilityFlags',
            config: {
                auth: false,
                policies: [],
                middlewares: [],
            },
        },
        {
            method: 'POST',
            path: '/stores/:id/visibility/recompute',
            handler: 'store.recomputeVisibilityFlags',
            config: {
                policies: [],
                middlewares: [],
            },
        },
    ],
};
