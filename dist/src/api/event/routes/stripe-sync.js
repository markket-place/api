"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    routes: [
        {
            method: 'POST',
            path: '/events/:documentId/stripe_sync',
            handler: 'event.stripeSync',
            config: {
                policies: [],
                middlewares: [],
            },
        }
    ]
};
