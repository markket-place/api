"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    routes: [
        {
            method: 'GET',
            path: '/events/:documentId/related',
            handler: 'event.related',
            config: {
                policies: [],
                middlewares: [],
            },
        },
    ],
};
