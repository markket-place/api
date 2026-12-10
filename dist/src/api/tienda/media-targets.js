"use strict";
/**
 * Media target registry for tienda uploads.
 * Source of truth for attachable content types/fields and media constraints.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.MEDIA_TARGETS = void 0;
exports.getMediaFieldConfig = getMediaFieldConfig;
exports.getMediaTargetConfig = getMediaTargetConfig;
exports.getMediaTargetsForClient = getMediaTargetsForClient;
exports.MEDIA_TARGETS = {
    store: {
        uid: 'api::store.store',
        fields: {
            logo: { mode: 'single', allowedTypes: ['images'] },
            cover: { mode: 'single', allowedTypes: ['images'] },
            slides: { mode: 'multiple', allowedTypes: ['images'] },
            favicon: { mode: 'single', allowedTypes: ['images'] },
            'seo.socialImage': { mode: 'single', allowedTypes: ['images',] },
        },
    },
    article: {
        uid: 'api::article.article',
        fields: {
            cover: { mode: 'single', allowedTypes: ['images'] },
            'seo.socialImage': { mode: 'single', allowedTypes: ['images',] },
        },
    },
    page: {
        uid: 'api::page.page',
        fields: {
            'seo.socialImage': { mode: 'single', allowedTypes: ['images',] },
        },
    },
    album: {
        uid: 'api::album.album',
        fields: {
            cover: { mode: 'single', allowedTypes: ['images'] },
            'seo.socialImage': { mode: 'single', allowedTypes: ['images',] },
            media: { mode: 'multiple', allowedTypes: ['images', 'videos'] },
        },
    },
    track: {
        uid: 'api::album.track',
        fields: {
            media: { mode: 'single', allowedTypes: ['images'] },
        },
    },
    product: {
        uid: 'api::product.product',
        fields: {
            thumbnail: { mode: 'single', allowedTypes: ['images'] },
            slides: { mode: 'multiple', allowedTypes: ['images'] },
            'seo.socialImage': { mode: 'single', allowedTypes: ['images',] },
        },
    },
    event: {
        uid: 'api::event.event',
        fields: {
            thumbnail: { mode: 'single', allowedTypes: ['images'] },
            slides: { mode: 'multiple', allowedTypes: ['images'] },
            'seo.socialImage': { mode: 'single', allowedTypes: ['images'] },
        },
    },
    shortner: {
        uid: 'api::shortner.shortner',
        fields: {
            image: { mode: 'single', allowedTypes: ['images'] },
        },
    },
};
function getMediaFieldConfig(contentType, field) {
    const target = exports.MEDIA_TARGETS[contentType];
    if (!target) {
        return null;
    }
    return target.fields[field] || null;
}
function getMediaTargetConfig(contentType) {
    return exports.MEDIA_TARGETS[contentType] || null;
}
function getMediaTargetsForClient() {
    return Object.entries(exports.MEDIA_TARGETS).map(([contentType, config]) => ({
        contentType,
        uid: config.uid,
        fields: Object.entries(config.fields).map(([field, fieldConfig]) => ({
            field,
            mode: fieldConfig.mode,
            allowedTypes: fieldConfig.allowedTypes,
        })),
    }));
}
