"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    routes: [
        {
            method: 'GET',
            path: '/products/:documentId/related',
            handler: 'product.related',
            config: {
                policies: [],
                middlewares: [],
            },
        },
    ],
};
