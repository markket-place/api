"use strict";
/**
 * inbox router
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    routes: [
        {
            method: 'GET',
            path: '/inbox',
            handler: 'inbox.listThreads',
        },
        {
            method: 'GET',
            path: '/inbox/thread/:threadId',
            handler: 'inbox.getThreadById',
        },
        {
            method: 'POST',
            path: '/inbox/thread/:threadKey/state',
            handler: 'inbox.updateThreadState',
        },
        {
            method: 'POST',
            path: '/inbox/thread/:threadId/outbound',
            handler: 'inbox.sendOutboundForThread',
        },
        {
            method: 'POST',
            path: '/inbox/attachments',
            handler: 'inbox.uploadAttachment',
        },
        {
            method: 'POST',
            path: '/inbox/outbound',
            handler: 'inbox.sendOutbound',
        },
        {
            method: 'POST',
            path: '/inbox/inbound',
            handler: 'inbox.processInbound',
            config: {
                auth: false,
                policies: [],
                middlewares: [],
            },
        },
    ],
};
