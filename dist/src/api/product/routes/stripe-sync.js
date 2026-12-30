"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    routes: [
        {
            method: 'POST',
            path: '/products/:documentId/stripe_sync',
            handler: 'product.stripeSync',
            config: {
                policies: [],
                middlewares: [],
            },
        }
    ]
};
