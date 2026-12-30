"use strict";
/**
 * inbox controller
 */
Object.defineProperty(exports, "__esModule", { value: true });
const strapi_1 = require("@strapi/strapi");
const api_auth_1 = require("../../../services/api-auth");
const sendgrid_inbox_1 = require("../services/sendgrid-inbox");
function getInboundSecret() {
    return process.env.SENDGRID_INBOUND_SECRET || process.env.INBOX_WEBHOOK_SECRET || '';
}
exports.default = strapi_1.factories.createCoreController('api::inbox.inbox', ({ strapi }) => ({
    async processInbound(ctx) {
        const expectedSecret = getInboundSecret();
        const providedSecret = ctx.request?.query?.secret || ctx.request?.body?.secret || ctx.request?.headers?.['x-inbox-secret'];
        if (expectedSecret && providedSecret !== expectedSecret) {
            return ctx.unauthorized('Invalid inbox webhook secret');
        }
        try {
            const result = await (0, sendgrid_inbox_1.createInboxThreadRecord)({ strapi, ctx });
            return ctx.send(result);
        }
        catch (error) {
            strapi.log.error('Inbox inbound failed', error);
            return ctx.send({ status: 'error', message: 'Failed to process inbound email' });
        }
    },
    async sendOutbound(ctx) {
        try {
            const result = await (0, sendgrid_inbox_1.sendSendGridOutboundEmail)({ strapi, ctx });
            return ctx.send(result);
        }
        catch (error) {
            strapi.log.error('Inbox outbound failed', error);
            return ctx.badRequest(error.message || 'Failed to send outbound email');
        }
    },
    async sendOutboundForThread(ctx) {
        try {
            const result = await (0, sendgrid_inbox_1.sendSendGridOutboundReplyByThread)({ strapi, ctx });
            return ctx.send(result);
        }
        catch (error) {
            strapi.log.error('Inbox thread outbound failed', error);
            return ctx.badRequest(error.message || 'Failed to send outbound thread reply');
        }
    },
    async getThreadById(ctx) {
        try {
            const user = (0, api_auth_1.requireUser)(ctx);
            if (!user)
                return;
            const result = await (0, sendgrid_inbox_1.getInboxThreadById)({ strapi, ctx });
            return ctx.send(result);
        }
        catch (error) {
            strapi.log.error('Inbox get thread failed', error);
            return ctx.badRequest(error.message || 'Failed to load inbox thread');
        }
    },
    async listThreads(ctx) {
        try {
            const user = (0, api_auth_1.requireUser)(ctx);
            if (!user)
                return;
            const query = ctx.request?.query || {};
            const storeSlug = String(query.store || query.storeSlug || '').trim();
            const storeId = String(query.storeId || query.storeDocumentId || '').trim();
            const storeRef = storeId || storeSlug;
            if (!storeRef) {
                return ctx.badRequest('Missing store context. Provide `store` (slug) or `storeId` (documentId).');
            }
            const access = await (0, api_auth_1.checkStoreAccess)(strapi, user.id, storeRef);
            if (!access?.store || !access?.hasAccess) {
                return ctx.notFound(api_auth_1.ERRORS.RESOURCE_UNAVAILABLE_MESSAGE);
            }
            ctx.state.inboxStore = access.store;
            const result = await (0, sendgrid_inbox_1.listInboxThreadsForUser)({ strapi, ctx });
            return ctx.send(result);
        }
        catch (error) {
            strapi.log.error('Inbox list failed', error);
            return ctx.internalServerError(error.message || 'Failed to load inbox threads');
        }
    },
    async uploadAttachment(ctx) {
        try {
            const user = (0, api_auth_1.requireUser)(ctx);
            if (!user)
                return;
            const files = ctx.request?.files || {};
            const file = files.file || files.files || Object.values(files)[0];
            const upload = Array.isArray(file) ? file[0] : file;
            if (!upload)
                return ctx.badRequest('Missing file');
            const result = await strapi.plugin('upload').service('upload').upload({
                data: {
                    fileInfo: {
                        name: upload.name || 'attachment',
                        alternativeText: upload.name || null,
                        caption: '',
                    },
                },
                files: upload,
            });
            const uploaded = Array.isArray(result) ? result[0] : result;
            if (!uploaded?.id)
                return ctx.badRequest('Upload failed');
            const { makePublic } = strapi.plugin('upload').service('upload');
            if (typeof makePublic === 'function') {
                await makePublic(uploaded);
            }
            return ctx.send({
                data: {
                    id: uploaded.id,
                    name: uploaded.name,
                    url: uploaded.url,
                    mime: uploaded.mime,
                },
            });
        }
        catch (error) {
            strapi.log.error('Inbox attachment upload failed', error);
            return ctx.badRequest(error.message || 'Failed to upload attachment');
        }
    },
    async updateThreadState(ctx) {
        try {
            const result = await (0, sendgrid_inbox_1.updateInboxThreadState)({ strapi, ctx });
            return ctx.send(result);
        }
        catch (error) {
            strapi.log.error('Inbox thread update failed', error);
            return ctx.badRequest(error.message || 'Failed to update inbox thread');
        }
    },
}));
