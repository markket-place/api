"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const startup_status_1 = require("../startup-status");
exports.default = (config, { strapi }) => {
    return async (ctx, next) => {
        // Health check endpoints for Laravel Cloud and general health checks
        const healthPaths = ['/', '/_health', '/health', '/healthz', '/up'];
        if (healthPaths.includes(ctx.path) && ctx.method === 'GET') {
            // Check our custom startup status first
            const isReady = startup_status_1.startupStatus.isReady();
            const uptimeInfo = startup_status_1.startupStatus.getStatus();
            if (isReady) {
                ctx.status = 200;
                ctx.body = {
                    status: 'ok',
                    timestamp: new Date().toISOString(),
                    service: 'strapi',
                    version: strapi?.config?.get('info.version') || 'unknown',
                    uptime: process.uptime(),
                    ready: true
                };
            }
            else {
                // During startup, we still respond with a healthy status to prevent restart loops
                // But indicate that we're still initializing
                ctx.status = 200;
                ctx.body = {
                    status: 'starting',
                    timestamp: new Date().toISOString(),
                    service: 'strapi',
                    uptime: uptimeInfo.uptime,
                    ready: false,
                    note: 'Application is starting up, please wait'
                };
            }
            return;
        }
        await next();
    };
};
