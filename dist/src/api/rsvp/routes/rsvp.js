"use strict";
/**
 * rsvp router
 */
Object.defineProperty(exports, "__esModule", { value: true });
const strapi_1 = require("@strapi/strapi");
exports.default = strapi_1.factories.createCoreRouter('api::rsvp.rsvp', {
    config: {
        create: {
            middlewares: [
                {
                    name: 'api::rsvp.notification',
                    config: {}
                }
            ]
        }
    }
});
