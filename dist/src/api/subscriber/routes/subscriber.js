"use strict";
/**
 * subscriber router
 */
Object.defineProperty(exports, "__esModule", { value: true });
const strapi_1 = require("@strapi/strapi");
/**
 * TODO(newsletter-phase-1): Planned custom routes
 * - POST /subscribers/subscribe
 * - GET /subscribers/:documentId/sync-status
 * - POST /subscribers/:documentId/sync
 *
 * Note: Keep core router for now; add explicit custom route file when implementation begins.
 */
exports.default = strapi_1.factories.createCoreRouter('api::subscriber.subscriber');
