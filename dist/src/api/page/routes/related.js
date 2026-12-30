"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    routes: [
        {
            method: 'GET',
            path: '/pages/:documentId/related',
            handler: 'page.related',
            config: {
                policies: [],
                middlewares: [],
            },
        },
    ],
};
