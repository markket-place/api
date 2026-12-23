"use strict";
/**
 * article controller
 */
Object.defineProperty(exports, "__esModule", { value: true });
const strapi_1 = require("@strapi/strapi");
const related_content_1 = require("../../../services/related-content");
exports.default = strapi_1.factories.createCoreController('api::article.article', ({ strapi }) => ({
    async related(ctx) {
        return (0, related_content_1.getRelatedContent)(strapi, ctx, 'article');
    },
}));
