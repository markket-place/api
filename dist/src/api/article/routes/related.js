"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    routes: [
        {
            method: 'GET',
            path: '/articles/:documentId/related',
            handler: 'article.related',
            config: {
                policies: [],
                middlewares: [],
            },
        },
    ],
};
