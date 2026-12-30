"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.upsertDefaultStarterPagesForStore = upsertDefaultStarterPagesForStore;
exports.upsertStarterPagesForStore = upsertStarterPagesForStore;
exports.upsertStarterArticleForStore = upsertStarterArticleForStore;
exports.createCategoriesForStore = createCategoriesForStore;
exports.seedStarterContent = seedStarterContent;
const helpers_1 = require("../helpers");
function buildStarterPageTemplates(storeName) {
    return [
        {
            title: 'Homepage',
            slug: 'home',
            content: [
                {
                    type: 'heading',
                    level: 1,
                    children: [
                        {
                            type: 'text',
                            text: `Welcome to ${storeName}`,
                        },
                    ],
                },
                {
                    type: 'paragraph',
                    children: [
                        {
                            type: 'text',
                            text: `${storeName} is a focused space for useful ideas, practical resources, and updates that help people move forward.`,
                        },
                    ],
                },
                {
                    type: 'paragraph',
                    children: [
                        {
                            type: 'text',
                            text: 'Start with the essentials, explore what is new, and check back for steady improvements each week.',
                        },
                    ],
                },
            ],
            seo: {
                metaTitle: `${storeName} Home`,
                metaDescription: `Explore ${storeName}: useful resources, fresh updates, and a clear path to get started.`,
            },
        },
        {
            title: `${storeName} Newsletter`,
            slug: 'newsletter',
            content: [
                {
                    type: 'heading',
                    level: 1,
                    children: [
                        {
                            type: 'text',
                            text: 'Stay close to the story',
                        },
                    ],
                },
                {
                    type: 'paragraph',
                    children: [
                        {
                            type: 'text',
                            text: `Sign up for useful updates, new ideas, and occasional highlights from ${storeName}.`,
                        },
                    ],
                },
                {
                    type: 'paragraph',
                    children: [
                        {
                            type: 'text',
                            text: 'No noise, just meaningful updates when there is something genuinely worth sharing.',
                        },
                    ],
                },
            ],
            seo: {
                metaTitle: `${storeName} Newsletter`,
                metaDescription: `Subscribe to ${storeName} for clear updates, practical ideas, and occasional highlights.`,
            },
        },
        {
            title: `About ${storeName}`,
            slug: 'about',
            content: [
                {
                    type: 'heading',
                    level: 1,
                    children: [
                        {
                            type: 'text',
                            text: 'About',
                        },
                    ],
                },
                {
                    type: 'paragraph',
                    children: [
                        {
                            type: 'text',
                            text: `${storeName} exists to share thoughtful work, useful guidance, and a clear perspective on what matters.`,
                        },
                    ],
                },
                {
                    type: 'paragraph',
                    children: [
                        {
                            type: 'text',
                            text: 'Everything here is designed to be practical, trustworthy, and easy to apply in real life.',
                        },
                    ],
                },
            ],
            seo: {
                metaTitle: `About ${storeName}`,
                metaDescription: `Learn the story behind ${storeName} and the values guiding its work and updates.`,
            },
        },
    ];
}
async function upsertDefaultStarterPagesForStore(strapiInstance, params) {
    const { defaultLocale, storeDocumentId, ownerId, storeName, regenerate } = params;
    return upsertStarterPagesForStore(strapiInstance, {
        defaultLocale,
        storeDocumentId,
        ownerId,
        templates: buildStarterPageTemplates(storeName),
        regenerate,
    });
}
async function seedAndPublishStarterPages(strapiInstance, params) {
    const { defaultLocale, storeDocumentId, ownerId, storeName } = params;
    await upsertDefaultStarterPagesForStore(strapiInstance, {
        defaultLocale,
        storeDocumentId,
        ownerId,
        storeName,
        regenerate: false,
    });
}
function buildStarterArticleTemplate(storeName, storeSlug) {
    return {
        title: `A first note from ${storeName}`,
        slug: `first-note-${storeSlug}`,
        content: [
            {
                type: 'heading',
                level: 1,
                children: [
                    {
                        type: 'text',
                        text: `Hello from ${storeName}`,
                    },
                ],
            },
            {
                type: 'paragraph',
                children: [
                    {
                        type: 'text',
                        text: `${storeName} is now open, and this first note is our way of saying welcome.`,
                    },
                ],
            },
            {
                type: 'paragraph',
                children: [
                    {
                        type: 'text',
                        text: 'Expect useful ideas, occasional stories, and timely updates whenever something meaningful is ready.',
                    },
                ],
            },
        ],
        seo: {
            metaTitle: `A first note from ${storeName}`,
            metaDescription: `Meet ${storeName} in this opening note and discover what is coming next.`,
        },
    };
}
async function upsertStarterPagesForStore(strapiInstance, params) {
    const { defaultLocale, storeDocumentId, ownerId, templates, regenerate } = params;
    const existingPages = await strapiInstance.documents('api::page.page').findMany({
        locale: defaultLocale,
        filters: {
            store: { documentId: storeDocumentId },
            slug: { $in: templates.map(page => page.slug) },
        },
        fields: ['documentId', 'slug', 'publishedAt'],
        limit: 20,
    });
    const existingBySlug = new Map();
    for (const page of existingPages || []) {
        if (page?.slug) {
            existingBySlug.set(String(page.slug), page);
        }
    }
    const created = [];
    const updated = [];
    const skipped = [];
    for (const template of templates) {
        const existing = existingBySlug.get(template.slug);
        if (existing && !regenerate) {
            // Keep deterministic content untouched but ensure it is published for storefront use.
            if (existing?.documentId && !existing?.publishedAt) {
                await strapiInstance.documents('api::page.page').publish({
                    documentId: existing.documentId,
                    locale: defaultLocale,
                });
            }
            skipped.push(template.slug);
            continue;
        }
        if (existing?.documentId) {
            await strapiInstance.documents('api::page.page').update({
                documentId: existing.documentId,
                locale: defaultLocale,
                data: {
                    title: template.title,
                    is_active: true,
                    seo: template.seo,
                    content: template.content,
                },
            });
            await strapiInstance.documents('api::page.page').publish({
                documentId: existing.documentId,
                locale: defaultLocale,
            });
            updated.push(template.slug);
            continue;
        }
        const createdPage = await strapiInstance.documents('api::page.page').create({
            locale: defaultLocale,
            data: {
                title: template.title,
                slug: template.slug,
                is_active: true,
                store: storeDocumentId,
                owner: ownerId,
                seo: template.seo,
                ...(template.content ? { content: template.content } : {}),
            },
        });
        await strapiInstance.documents('api::page.page').publish({
            documentId: createdPage.documentId,
            locale: defaultLocale,
        });
        created.push(template.slug);
    }
    return { created, updated, skipped };
}
async function upsertStarterArticleForStore(strapiInstance, params) {
    const { storeDocumentId, template, regenerate } = params;
    const existingArticles = await strapiInstance.documents('api::article.article').findMany({
        filters: {
            store: { documentId: storeDocumentId },
            slug: template.slug,
        },
        fields: ['documentId', 'slug', 'publishedAt'],
        limit: 1,
    });
    const existing = existingArticles?.[0] || null;
    if (existing && !regenerate) {
        if (existing?.documentId && !existing?.publishedAt) {
            await strapiInstance.documents('api::article.article').publish({
                documentId: existing.documentId,
            });
        }
        return { status: 'skipped', slug: template.slug, documentId: existing.documentId };
    }
    if (existing?.documentId) {
        await strapiInstance.documents('api::article.article').update({
            documentId: existing.documentId,
            data: {
                title: template.title,
                slug: template.slug,
                store: storeDocumentId,
                content: template.content,
                seo: template.seo,
            },
        });
        await strapiInstance.documents('api::article.article').publish({ documentId: existing.documentId });
        return { status: 'updated', slug: template.slug, documentId: existing.documentId };
    }
    const starterArticle = await strapiInstance.documents('api::article.article').create({
        data: {
            title: template.title,
            slug: template.slug,
            store: storeDocumentId,
            content: template.content,
            seo: template.seo,
        },
    });
    await strapiInstance.documents('api::article.article').publish({ documentId: starterArticle.documentId });
    return { status: 'created', slug: template.slug, documentId: starterArticle.documentId };
}
async function createCategoriesForStore(strapiInstance, params) {
    const { storeDocumentId, ownerId, categories } = params;
    const created = [];
    const skipped = [];
    const failed = [];
    for (const name of categories) {
        const slug = (0, helpers_1.slugifyValue)(name);
        if (!slug) {
            skipped.push(name);
            continue;
        }
        try {
            const existing = await strapiInstance.documents('api::category.category').findMany({
                filters: {
                    slug: { $eq: slug },
                    stores: { documentId: { $eq: storeDocumentId } },
                },
                fields: ['documentId'],
                limit: 1,
            });
            if (existing?.length) {
                skipped.push(name);
                continue;
            }
            await strapiInstance.documents('api::category.category').create({
                data: {
                    name,
                    slug,
                    is_active: true,
                    stores: { connect: [{ documentId: storeDocumentId }] },
                    owner: ownerId,
                },
            });
            created.push(name);
        }
        catch (error) {
            failed.push({ name, error: error?.message || 'create failed' });
        }
    }
    return { created, skipped, failed };
}
async function seedStarterContent(strapiInstance, context) {
    await seedAndPublishStarterPages(strapiInstance, {
        defaultLocale: context.defaultLocale,
        storeDocumentId: context.storeDocumentId,
        ownerId: context.ownerId,
        storeName: context.storeName,
    });
    await upsertStarterArticleForStore(strapiInstance, {
        storeDocumentId: context.storeDocumentId,
        template: buildStarterArticleTemplate(context.storeName, context.storeSlug),
        regenerate: false,
    });
}
