"use strict";
/**
 * Store compatibility action routes
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    routes: [
        {
            method: 'POST',
            path: '/stores/:id/actions/publish',
            handler: 'store.publishAction',
            config: {
                policies: [],
                middlewares: [],
            },
        },
        {
            method: 'POST',
            path: '/stores/:id/actions/unpublish',
            handler: 'store.unpublishAction',
            config: {
                policies: [],
                middlewares: [],
            },
        },
    ],
};
