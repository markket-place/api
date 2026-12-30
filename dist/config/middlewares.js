"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = [
    'strapi::logger',
    'strapi::errors',
    'global::short-url', // Custom middleware for /s/:slug redirects
    'global::health-check', // Health check middleware for Laravel Cloud
    {
        name: 'strapi::security',
        config: {
            contentSecurityPolicy: {
                useDefaults: true,
                directives: {
                    'connect-src': ["'self'", 'https:'],
                    'img-src': [
                        "'self'",
                        'data:',
                        'blob:',
                        '*.digitaloceanspaces.com',
                        'https://objects.markket.place',
                        '*.markket.place'
                    ],
                    'media-src': [
                        "'self'",
                        'data:',
                        'blob:',
                        'https://objects.markket.place',
                        '*.digitaloceanspaces.com',
                        '*.markket.place'
                    ],
                    upgradeInsecureRequests: null,
                },
            },
        },
    },
    'strapi::cors',
    'strapi::poweredBy',
    'strapi::query',
    {
        name: 'strapi::body',
        config: {
            includeUnparsed: true,
            jsonLimit: '10mb',
            formLimit: '10mb',
            textLimit: '10mb',
            encoding: 'utf-8',
            formidable: {
                maxFileSize: 200 * 1024 * 1024, // 200mb
            },
        },
    },
    'strapi::session',
    'strapi::favicon',
    'strapi::public',
];
