"use strict";
/**
 * API Explorer route for testing endpoints
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    routes: [
        {
            method: 'GET',
            path: '/api-explorer',
            handler: 'store.apiExplorer',
            config: {
                auth: false,
                policies: [],
                middlewares: [],
            },
        },
        {
            method: 'GET',
            path: '/api-explorer.js',
            handler: 'store.apiExplorerJS',
            config: {
                auth: false,
                policies: [],
                middlewares: [],
            },
        },
    ],
};
