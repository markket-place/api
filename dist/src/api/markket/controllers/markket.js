"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * markket controller
 *
 *  Manages extensions flow
 *
 * Features:
 *  - Activity log
 *  - Stripe webhooks
 *  - Stripe payment links
 *  - Stripe connect actions
 *  - Twilio Sendgrid emails
 *
 * @TODO: Abstract model creation to utilities
 */
const package_json_1 = require("../../../../package.json");
const crypto = __importStar(require("crypto"));
const { createCoreController } = require('@strapi/strapi').factories;
const modelId = "api::markket.markket";
const actions_1 = require("../services/actions");
const stripe_1 = require("../services/stripe");
const stripe_fees_retriever_1 = require("../services/stripe-fees-retriever");
const email_template_1 = require("../services/notification/email.template");
const openrouter_1 = require("../../../services/openrouter");
const NODE_ENV = process.env.NODE_ENV || 'development';
const STRIPE_PUBLIC_KEY = process.env.STRIPE_PUBLIC_KEY || '';
const SENDGRID_REPLY_TO_EMAIL = process.env.SENDGRID_REPLY_TO_EMAIL || '';
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN || '';
const OPEN_ROUTER_MODEL_SMS = process.env.OPEN_ROUTER_MODEL_SMS || process.env.OPEN_ROUTER_MODEL || 'openai/gpt-4o-mini';
const DEFAULT_STORE_SLUG = process.env.MARKKET_STORE_SLUG || 'next';
const USER_CONTEXT_UID = 'api::user-context.user-context';
const APPLE_APP_STORE_CONNECT_WEBHOOK_SECRET = process.env.APPLE_APP_STORE_CONNECT_WEBHOOK_SECRET || '';
const APPLE_WEBHOOK_HEADER_ALLOWLIST = [
    'content-type',
    'user-agent',
    'authorization',
    'x-forwarded-for',
    'x-real-ip',
    'apple-server-environment',
    'apple-notification-type',
    'x-apple-jws-signature',
];
/**
 * Verify Twilio webhook signature to ensure authenticity
 * Implements Twilio's official signature validation algorithm
 */
const verifyTwilioSignature = (twilioSignature, url, params, authToken) => {
    if (!authToken) {
        console.warn('TWILIO_AUTH_TOKEN not present');
        return false;
    }
    if (!twilioSignature) {
        console.warn('missing-header:X-Twilio-Signature');
        return false;
    }
    try {
        // Build the signature string according to Twilio spec
        const data = Object.keys(params || {})
            .sort()
            .reduce((acc, key) => {
            return acc + key + (params[key] || '');
        }, url);
        const expectedSignature = crypto
            .createHmac('sha1', authToken)
            .update(Buffer.from(data, 'utf-8'))
            .digest('base64');
        // Timing-safe comparison to prevent timing attacks
        return crypto.timingSafeEqual(Buffer.from(twilioSignature, 'base64'), Buffer.from(expectedSignature, 'base64'));
    }
    catch (error) {
        console.error('Twilio signature verification error:', error);
        return false;
    }
};
/**
 * email:jo***@example.com
 */
const censor = (to) => {
    return (Array.isArray(to)
        ? to.map(email => email.replace(/^(.{2})[^@]*(@.*)$/, '$1***$2')).join(', ')
        : to.replace(/^(.{2})[^@]*(@.*)$/, '$1***$2'));
};
const pickWebhookHeaders = (headers = {}) => {
    const out = {};
    for (const key of APPLE_WEBHOOK_HEADER_ALLOWLIST) {
        const value = headers[key];
        if (typeof value === 'string' && value.trim()) {
            out[key] = value;
        }
    }
    return out;
};
const safeCompare = (left, right) => {
    const leftBuffer = Buffer.from(left);
    const rightBuffer = Buffer.from(right);
    if (leftBuffer.length !== rightBuffer.length) {
        return false;
    }
    return crypto.timingSafeEqual(leftBuffer, rightBuffer);
};
const hasValidBearerSecret = (authorizationHeader, expectedSecret) => {
    if (!expectedSecret) {
        return true;
    }
    if (!authorizationHeader || !authorizationHeader.startsWith('Bearer ')) {
        return false;
    }
    const providedSecret = authorizationHeader.slice('Bearer '.length).trim();
    if (!providedSecret) {
        return false;
    }
    return safeCompare(providedSecret, expectedSecret);
};
const escapeXml = (value) => {
    return String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
};
const buildTwimlMessage = (message) => {
    return `<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  <Message>${escapeXml(message)}</Message>\n</Response>`;
};
const normalizeMessagingPhone = (value) => String(value || '').replace(/^whatsapp:/, '').trim();
const compactText = (value, maxLength = 180) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
const getMessagingChannel = (value) => {
    const normalized = String(value || '').toLowerCase();
    return normalized.startsWith('whatsapp:') ? 'whatsapp' : 'sms';
};
const buildUserSnapshot = (user, channel, phone, existingSnapshot) => {
    if (!user && !existingSnapshot) {
        return null;
    }
    const baseSnapshot = existingSnapshot && typeof existingSnapshot === 'object' ? existingSnapshot : {};
    return {
        ...baseSnapshot,
        channel,
        phone,
        username: user?.username || baseSnapshot.username || null,
        displayName: user?.displayName || baseSnapshot.displayName || null,
        preferredChannel: user?.preferredChannel || baseSnapshot.preferredChannel || null,
        lastChannelUsed: user?.lastChannelUsed || baseSnapshot.lastChannelUsed || null,
        bio: compactText(user?.bio || baseSnapshot.bio || '', 180) || null,
    };
};
const buildUserContextMessage = (snapshot, channel) => {
    if (!snapshot) {
        return '';
    }
    const parts = [
        snapshot.displayName ? `name=${snapshot.displayName}` : '',
        snapshot.username ? `username=${snapshot.username}` : '',
        snapshot.preferredChannel ? `preferredChannel=${snapshot.preferredChannel}` : '',
        snapshot.lastChannelUsed ? `lastChannelUsed=${snapshot.lastChannelUsed}` : '',
        snapshot.bio ? `bio=${snapshot.bio}` : '',
    ].filter(Boolean);
    if (parts.length === 0) {
        return `Known messaging user on ${channel}.`;
    }
    return `Known messaging user on ${channel}: ${parts.join('; ')}.`;
};
const normalizeRecentMessages = (value) => {
    if (!Array.isArray(value)) {
        return [];
    }
    return value
        .map((entry) => ({
        role: entry?.role === 'assistant' ? 'assistant' : 'user',
        content: compactText(entry?.content || '', 280),
        at: entry?.at || null,
    }))
        .filter((entry) => entry.content)
        .slice(-6);
};
const appendRecentMessages = (existingMessages, additions) => {
    return [...normalizeRecentMessages(existingMessages), ...normalizeRecentMessages(additions)].slice(-6);
};
const buildConversationSummary = (channel, recentMessages) => {
    const normalizedMessages = normalizeRecentMessages(recentMessages);
    const recentUserInputs = normalizedMessages
        .filter((entry) => entry.role === 'user')
        .slice(-3)
        .map((entry) => compactText(entry.content, 110));
    const lastAssistantReply = normalizedMessages
        .filter((entry) => entry.role === 'assistant')
        .slice(-1)[0]?.content;
    const parts = [
        `channel=${channel}`,
        recentUserInputs.length > 0 ? `recent_user_messages=${recentUserInputs.join(' | ')}` : '',
        lastAssistantReply ? `last_assistant_reply=${compactText(lastAssistantReply, 140)}` : '',
    ].filter(Boolean);
    return parts.join('; ').slice(0, 480);
};
const getMessagingUserContext = async (strapi, from, storeDocumentId) => {
    const normalizedPhone = normalizeMessagingPhone(from);
    const channel = getMessagingChannel(from);
    if (!normalizedPhone) {
        return {
            normalizedPhone,
            channel,
            user: null,
            userContext: '',
            userSnapshot: null,
            contextRecord: null,
            conversationSummary: '',
            conversationHistory: [],
        };
    }
    const users = await strapi.documents('plugin::users-permissions.user').findMany({
        filters: { phone: normalizedPhone },
        fields: ['username', 'displayName', 'bio', 'preferredChannel', 'lastChannelUsed', 'phone', 'documentId'],
        limit: 1,
    });
    const user = users && users.length > 0 ? users[0] : null;
    const contextRows = await strapi.documents(USER_CONTEXT_UID).findMany({
        filters: {
            external_user_key: normalizedPhone,
            channel,
            ...(storeDocumentId ? { store: { documentId: storeDocumentId } } : {}),
        },
        limit: 1,
    });
    const contextRecord = contextRows && contextRows.length > 0 ? contextRows[0] : null;
    const userSnapshot = buildUserSnapshot(user, channel, normalizedPhone, contextRecord?.user_snapshot);
    return {
        normalizedPhone,
        channel,
        user,
        userSnapshot,
        userContext: buildUserContextMessage(userSnapshot, channel),
        contextRecord,
        conversationSummary: compactText(contextRecord?.conversation_summary || '', 480),
        conversationHistory: normalizeRecentMessages(contextRecord?.recent_messages),
    };
};
const persistMessagingUserContext = async (strapi, input) => {
    if (!input.normalizedPhone) {
        return null;
    }
    const data = {
        external_user_key: input.normalizedPhone,
        phone: input.normalizedPhone,
        channel: input.channel,
        ...(input.storeDocumentId ? { store: input.storeDocumentId } : {}),
        ...(input.user?.documentId ? { user: input.user.documentId } : {}),
        user_snapshot: input.userSnapshot || null,
        recent_messages: normalizeRecentMessages(input.recentMessages),
        conversation_summary: compactText(input.conversationSummary || '', 480),
        working_memory: {
            last_model: OPEN_ROUTER_MODEL_SMS,
            last_updated_at: input.lastOutboundAt,
        },
        message_count: Number(input.contextRecord?.message_count || 0) + 1,
        last_inbound_at: input.lastInboundAt,
        last_outbound_at: input.lastOutboundAt,
    };
    if (input.contextRecord?.documentId) {
        return strapi.documents(USER_CONTEXT_UID).update({
            documentId: input.contextRecord.documentId,
            data,
        });
    }
    return strapi.documents(USER_CONTEXT_UID).create({ data });
};
const generateMarkketOneSentenceReply = async (strapi, incomingMessage, options) => {
    const fallback = 'Love that. Keep it simple today: publish one clear update and one product, then share the link.';
    const userMessage = String(incomingMessage || '').trim();
    if (!userMessage) {
        return fallback;
    }
    const normalizedPhone = normalizeMessagingPhone(options?.from || '');
    const history = (options?.conversationHistory || []).filter((entry) => entry.content).slice(-4);
    const systemContext = [
        'You are Markket, the nicest CMS for creators. Reply in exactly one short sentence, warm and useful, no emojis, no markdown, no links, and never mention buying/visiting.',
        normalizedPhone ? `The sender is identified by phone ${normalizedPhone}.` : '',
        options?.userContext ? `Known CRM context: ${options.userContext}` : 'No known CRM context for this sender.',
        options?.conversationSummary ? `Conversation summary: ${options.conversationSummary}` : 'No stored conversation summary is available.',
        history.length > 0 ? 'Use the recent conversation for continuity and avoid repeating yourself.' : 'No prior conversation context is available.',
    ].filter(Boolean).join(' ');
    const completion = await (0, openrouter_1.openRouterChatCompletion)({
        model: OPEN_ROUTER_MODEL_SMS,
        temperature: 0.8,
        maxTokens: 90,
        messages: [
            {
                role: 'system',
                content: systemContext,
            },
            ...history,
            {
                role: 'user',
                content: userMessage,
            },
        ],
    });
    if (!completion.ok) {
        return fallback;
    }
    return (0, openrouter_1.forceOneSentence)(completion.content, fallback);
};
const summarizeWebhookBody = (body) => {
    if (!body || typeof body !== 'object') {
        return {
            type: typeof body,
            keys: [],
            hasSignedPayload: false,
        };
    }
    return {
        type: Array.isArray(body) ? 'array' : 'object',
        keys: Object.keys(body),
        hasSignedPayload: typeof body?.signedPayload === 'string' && body.signedPayload.length > 0,
        hasPostbackSequenceIndex: typeof body?.postbackSequenceIndex !== 'undefined',
        hasSourceAppId: typeof body?.sourceAppId !== 'undefined',
        webhookEvent: body?.eventType || body?.type || body?.notificationType || body?.data?.type || null,
        webhookSubEvent: body?.subtype || body?.notificationSubType || body?.data?.attributes?.notificationSubType || null,
    };
};
const createWebhookAuditRecord = async (strapi, key, ctx, body) => {
    try {
        const summary = summarizeWebhookBody(body);
        const receivedAt = new Date().toISOString();
        await strapi.service(modelId).create({
            locale: 'en',
            data: {
                key: key,
                source: 'apple',
                webhook: key.replace(/^apple\./, ''),
                eventType: summary.webhookEvent || null,
                eventSubType: summary.webhookSubEvent || null,
                requestPath: ctx.request?.path || '',
                receivedAt: receivedAt,
                content: {
                    received_at: receivedAt,
                    method: ctx.request?.method || 'POST',
                    path: ctx.request?.path || '',
                    ip: ctx.request?.ip || ctx.request?.headers?.['x-forwarded-for'] || null,
                    headers: pickWebhookHeaders(ctx.request?.headers || {}),
                    summary,
                    payload: body,
                },
                user_key_or_id: 'apple_webhook',
            }
        });
    }
    catch (error) {
        console.error('[APPLE_WEBHOOK] Failed to persist webhook payload:', error.message);
    }
};
module.exports = createCoreController(modelId, ({ strapi }) => ({
    async about(ctx) {
        console.info('markket.get');
        ctx.send({
            message: 'about',
            data: {
                info: 'markkët.place',
                version: package_json_1.version,
                NODE_ENV,
                STRIPE_PUBLIC_KEY,
                SENDGRID_REPLY_TO_EMAIL,
            },
        });
    },
    /**
     * POST /api/markket/twilio-sms
     * Handle incoming SMS from Twilio and respond with TwiML
     * Security: Only processes verified webhooks from Twilio
     */
    async twilioSms(ctx) {
        console.info('🔔 Twilio SMS webhook received');
        // Default TwiML response - always sent regardless of verification
        const twiml = buildTwimlMessage('markket is here. Tell me what you are building and I will answer in one short sentence.');
        let isVerifiedWebhook = false;
        try {
            const body = ctx.request.body;
            const twilioSignature = ctx.request.headers['x-twilio-signature'];
            const normalizedSender = normalizeMessagingPhone(body?.From || '') || body?.From || '';
            // Get the full URL for signature verification
            const protocol = ctx.request.header['x-forwarded-proto'] || ctx.protocol;
            const host = ctx.request.header['x-forwarded-host'] || ctx.request.header.host;
            const url = `${protocol}://${host}${ctx.request.url}`;
            console.log('SMS.Details:', {
                from: body?.From,
                message_preview: body?.Body?.substring(0, 50) + '...',
                has_signature: !!twilioSignature
            });
            if (TWILIO_AUTH_TOKEN) {
                isVerifiedWebhook = verifyTwilioSignature(twilioSignature, url, body, TWILIO_AUTH_TOKEN);
                if (!isVerifiedWebhook) {
                    console.warn('Invalid Twilio signature - rejecting webhook');
                    // Log security incident
                    await strapi.service(modelId).create({
                        locale: 'en',
                        data: {
                            key: 'twilio.security.invalid_signature',
                            content: {
                                attempted_from: body?.From || 'unknown',
                                attempted_message: body?.Body || '',
                                signature_provided: !!twilioSignature,
                                url: url,
                                timestamp: new Date().toISOString(),
                                severity: 'warning',
                                action: 'webhook_rejected'
                            },
                            user_key_or_id: 'security_log',
                        }
                    });
                    // Respond normally to avoid webhook retries
                    ctx.set('Content-Type', 'text/xml');
                    ctx.status = 200;
                    return ctx.send(twiml);
                }
                console.info('Twilio signature verified: incoming sms');
            }
            else {
                console.warn('TWILIO_AUTH_TOKEN not present');
                // isVerifiedWebhook = true; // Allow processing in development
            }
            // Only create SMS records for verified webhooks
            if (isVerifiedWebhook) {
                await strapi.service(modelId).create({
                    locale: 'en',
                    data: {
                        key: 'twilio.incoming.sms',
                        content: {
                            from: body?.From || 'unknown',
                            to: body?.To || 'unknown',
                            message: body?.Body || '',
                            messageSid: body?.MessageSid || '',
                            accountSid: body?.AccountSid || '',
                            timestamp: new Date().toISOString(),
                            verified: !!TWILIO_AUTH_TOKEN,
                            webhook_source: 'twilio_sms'
                        },
                        user_key_or_id: normalizedSender,
                    }
                });
                console.info(`incoming.SMS: ${body?.From} -> "${body?.Body?.substring(0, 30)}..."`);
                // Find store by slug with settings populated (single lookup)
                const stores = await strapi.documents('api::store.store').findMany({
                    filters: { slug: DEFAULT_STORE_SLUG },
                    populate: ['settings'],
                    limit: 1
                });
                const store = stores && stores.length > 0 ? stores[0] : null;
                const messagingContext = await getMessagingUserContext(strapi, body?.From || '', store?.documentId);
                if (messagingContext.normalizedPhone && ['sms', 'whatsapp'].includes(messagingContext.channel)) {
                    await strapi.service('api::auth-magic.auth-magic').updateUserChannelPreference(messagingContext.normalizedPhone, messagingContext.channel);
                }
                // Check for magic link keywords and generate TwiML response
                const autoReplyTwiML = await strapi.service('api::auth-magic.auth-magic').generateSmsAutoReplyTwiML(body?.From, body?.Body || '', store);
                if (autoReplyTwiML) {
                    console.info(`Twilio: Auto-replying with magic link to ${body?.From}`);
                    const autoReplyTimestamp = new Date().toISOString();
                    const autoReplyMessages = appendRecentMessages(messagingContext.conversationHistory, [
                        {
                            role: 'user',
                            content: body?.Body || '',
                            at: autoReplyTimestamp,
                        },
                        {
                            role: 'assistant',
                            content: 'Sent a magic login link.',
                            at: autoReplyTimestamp,
                        },
                    ]);
                    await persistMessagingUserContext(strapi, {
                        contextRecord: messagingContext.contextRecord,
                        storeDocumentId: store?.documentId,
                        normalizedPhone: messagingContext.normalizedPhone,
                        channel: messagingContext.channel,
                        user: messagingContext.user,
                        userSnapshot: messagingContext.userSnapshot,
                        recentMessages: autoReplyMessages,
                        conversationSummary: buildConversationSummary(messagingContext.channel, autoReplyMessages),
                        lastInboundAt: autoReplyTimestamp,
                        lastOutboundAt: autoReplyTimestamp,
                    });
                    await strapi.service(modelId).create({
                        locale: 'en',
                        data: {
                            key: 'twilio.auto_reply.magic_link',
                            content: {
                                to: body?.From,
                                trigger_message: body?.Body,
                                timestamp: new Date().toISOString()
                            },
                            user_key_or_id: normalizedSender,
                        }
                    });
                    ctx.set('Content-Type', 'text/xml');
                    ctx.status = 200;
                    return ctx.send(autoReplyTwiML);
                }
                const assistantReply = await generateMarkketOneSentenceReply(strapi, body?.Body || '', {
                    from: body?.From || '',
                    userContext: messagingContext.userContext,
                    conversationSummary: messagingContext.conversationSummary,
                    conversationHistory: messagingContext.conversationHistory,
                });
                const assistantReplyTwiml = buildTwimlMessage(assistantReply);
                const assistantReplyTimestamp = new Date().toISOString();
                const updatedMessages = appendRecentMessages(messagingContext.conversationHistory, [
                    {
                        role: 'user',
                        content: body?.Body || '',
                        at: assistantReplyTimestamp,
                    },
                    {
                        role: 'assistant',
                        content: assistantReply,
                        at: assistantReplyTimestamp,
                    },
                ]);
                await persistMessagingUserContext(strapi, {
                    contextRecord: messagingContext.contextRecord,
                    storeDocumentId: store?.documentId,
                    normalizedPhone: messagingContext.normalizedPhone,
                    channel: messagingContext.channel,
                    user: messagingContext.user,
                    userSnapshot: messagingContext.userSnapshot,
                    recentMessages: updatedMessages,
                    conversationSummary: buildConversationSummary(messagingContext.channel, updatedMessages),
                    lastInboundAt: assistantReplyTimestamp,
                    lastOutboundAt: assistantReplyTimestamp,
                });
                await strapi.service(modelId).create({
                    locale: 'en',
                    data: {
                        key: 'twilio.auto_reply.assistant',
                        content: {
                            to: body?.From || null,
                            trigger_message: body?.Body || '',
                            assistant_reply: assistantReply,
                            model: OPEN_ROUTER_MODEL_SMS,
                            timestamp: new Date().toISOString(),
                        },
                        user_key_or_id: normalizedSender,
                    },
                });
                ctx.set('Content-Type', 'text/xml');
                ctx.status = 200;
                return ctx.send(assistantReplyTwiml);
            }
        }
        catch (error) {
            console.error('Error processing Twilio webhook:', error);
            // Log the error but still respond to Twilio
            try {
                await strapi.service(modelId).create({
                    locale: 'en',
                    data: {
                        key: 'twilio.webhook.error',
                        content: {
                            error: error.message,
                            timestamp: new Date().toISOString(),
                            verified: isVerifiedWebhook
                        },
                        user_key_or_id: 'error_log',
                    }
                });
            }
            catch (logError) {
                console.error('Failed to log webhook error:', logError);
            }
        }
        // Always respond with TwiML
        ctx.set('Content-Type', 'text/xml');
        ctx.status = 200;
        return ctx.send(twiml);
    },
    /**
     * POST /api/markket/apple/app-store-server-notifications
     * Public placeholder endpoint for Apple's App Store Server Notifications V2.
     */
    async appleAppStoreServerNotifications(ctx) {
        const body = ctx.request.body || {};
        console.info('[APPLE_WEBHOOK] App Store Server Notification received', {
            hasSignedPayload: typeof body?.signedPayload === 'string',
            keys: typeof body === 'object' && body ? Object.keys(body) : [],
        });
        await createWebhookAuditRecord(strapi, 'apple.app_store_server_notification', ctx, body);
        return ctx.send({
            received: true,
            source: 'apple',
            webhook: 'app_store_server_notification',
            placeholder: true,
            message: 'Payload stored. JWS verification and notification decoding are not wired yet.',
        });
    },
    /**
     * POST /api/markket/apple/app-store-connect-webhooks
     * Public intake endpoint for App Store Connect webhooks like TestFlight, build,
     * version, release, asset pack, and feedback status changes.
     */
    async appleAppStoreConnectWebhooks(ctx) {
        const body = ctx.request.body || {};
        const authorizationHeader = ctx.request?.headers?.authorization;
        if (!hasValidBearerSecret(authorizationHeader, APPLE_APP_STORE_CONNECT_WEBHOOK_SECRET)) {
            console.warn('[APPLE_WEBHOOK] Rejected App Store Connect webhook with invalid secret');
            ctx.status = 401;
            return ctx.send({
                received: false,
                source: 'apple',
                webhook: 'app_store_connect',
                error: 'Invalid webhook authorization',
            });
        }
        const summary = summarizeWebhookBody(body);
        console.info('[APPLE_WEBHOOK] App Store Connect webhook received', {
            eventType: summary.webhookEvent,
            subEvent: summary.webhookSubEvent,
            keys: summary.keys,
        });
        await createWebhookAuditRecord(strapi, 'apple.app_store_connect_webhook', ctx, body);
        return ctx.send({
            received: true,
            source: 'apple',
            webhook: 'app_store_connect',
            placeholder: true,
            eventType: summary.webhookEvent,
            subEvent: summary.webhookSubEvent,
            message: 'Payload stored. Event-specific processing for TestFlight, build, version, release, asset pack, and feedback changes is not wired yet.',
        });
    },
    /**
     * POST /api/markket/apple/install-attribution
     * Public placeholder endpoint for Apple-origin install attribution or postback payloads.
     * Apple does not expose one universal app install webhook, so this route is intentionally generic.
     */
    async appleInstallAttribution(ctx) {
        const body = ctx.request.body || {};
        console.info('[APPLE_WEBHOOK] Install attribution payload received', {
            hasSourceAppId: typeof body?.sourceAppId !== 'undefined',
            keys: typeof body === 'object' && body ? Object.keys(body) : [],
        });
        await createWebhookAuditRecord(strapi, 'apple.install_attribution', ctx, body);
        return ctx.send({
            received: true,
            source: 'apple',
            webhook: 'install_attribution',
            placeholder: true,
            message: 'Payload stored. Map this route to the exact Apple attribution or install postback source you plan to use next.',
        });
    },
    /**
     * POST /api/markket/apple/skadnetwork
     * Public placeholder endpoint for SKAdNetwork postbacks.
     */
    async appleSkAdNetwork(ctx) {
        const body = ctx.request.body || {};
        console.info('[APPLE_WEBHOOK] SKAdNetwork payload received', {
            hasPostbackSequenceIndex: typeof body?.postbackSequenceIndex !== 'undefined',
            keys: typeof body === 'object' && body ? Object.keys(body) : [],
        });
        await createWebhookAuditRecord(strapi, 'apple.skadnetwork_postback', ctx, body);
        return ctx.send({
            received: true,
            source: 'apple',
            webhook: 'skadnetwork',
            placeholder: true,
            message: 'Payload stored. SKAdNetwork verification and conversion mapping are not wired yet.',
        });
    },
    /**
     * POST /api/markket/send-email
     * Send branded email using store settings
     */
    async email(ctx) {
        try {
            const { to, subject, content, title, store_id, from_name, reply_to, } = ctx.request.body;
            if (!to || !subject || !content || !title || !store_id) {
                return ctx.badRequest('400:email:[to,subject,content,title,store_id]');
            }
            const store = await strapi.documents('api::store.store').findOne({
                documentId: store_id,
                populate: ['settings', 'Logo'],
            });
            if (!store) {
                return ctx.badRequest(`404:store:${store_id}`);
            }
            const fromEmail = SENDGRID_REPLY_TO_EMAIL; // whitelisted in twilio settings
            const storeName = from_name || store?.settings?.store_name_override || store?.title;
            const replyToEmail = reply_to || store?.settings?.reply_to_email || fromEmail;
            await strapi.plugins['email'].services.email.send({
                to: Array.isArray(to) ? to : [to],
                from: `${storeName} <${fromEmail}>`,
                replyTo: replyToEmail,
                subject,
                html: (0, email_template_1.emailLayout)({
                    content,
                    title: title || subject,
                    store
                }),
            });
            console.info(`markket:email:${censor(to)}:store:${store_id}`);
            return ctx.send({
                message: 'sent',
                data: {
                    to,
                    subject,
                    store: store ? {
                        id: store.documentId,
                        title: store.title,
                        settings_applied: !!store.settings
                    } : null,
                }
            });
        }
        catch (error) {
            console.error('Error sending email:', error);
            return ctx.internalServerError('Failed to send email');
        }
    },
    async create(ctx) {
        return await (0, actions_1.createAction)(ctx);
    },
    /**
     * POST /api/markket/refresh-fees/:orderId
     * Manually trigger fee retrieval for an order
     */
    async refreshFees(ctx) {
        const { orderId } = ctx.params;
        if (!orderId) {
            return ctx.badRequest('Order ID required');
        }
        try {
            // Get order with payment intent
            const order = await strapi.documents('api::order.order').findOne({
                documentId: orderId
            });
            if (!order) {
                return ctx.notFound('Order not found');
            }
            const extraData = order.extra;
            const paymentIntent = extraData?.stripe_payment_intent;
            const isTest = !!extraData?.is_test;
            if (!paymentIntent) {
                return ctx.badRequest('Order has no payment intent');
            }
            console.log('[MARKKET_CONTROLLER] Manually refreshing fees', {
                orderId: orderId.substring(0, 10) + '...',
                paymentIntent: paymentIntent.substring(0, 10) + '...'
            });
            // Trigger fee retrieval
            await (0, stripe_fees_retriever_1.retrieveAndStoreActualFees)(orderId, paymentIntent, isTest);
            // Fetch updated order
            const updatedOrder = await strapi.documents('api::order.order').findOne({
                documentId: orderId
            });
            return ctx.send({
                message: 'Fee refresh triggered',
                data: {
                    orderId,
                    stripe_actual_fees: updatedOrder.extra?.stripe_actual_fees || null,
                    retrieval_status: updatedOrder.extra?.fees_retrieval_status || 'pending'
                }
            });
        }
        catch (error) {
            console.error('[MARKKET_CONTROLLER] Fee refresh failed:', error?.message);
            return ctx.internalServerError('Fee refresh failed');
        }
    },
    /**
     * GET /api/markket/debug-fees/:orderId
     * Debug fee retrieval status
     */
    async debugFees(ctx) {
        const { orderId } = ctx.params;
        const order = await strapi.documents('api::order.order').findOne({
            documentId: orderId
        });
        if (!order) {
            return ctx.notFound('Order not found');
        }
        const extraData = order.extra;
        return ctx.send({
            order_id: orderId,
            payment_intent: extraData?.stripe_payment_intent || 'missing',
            current_fees: extraData?.stripe_actual_fees || null,
            retrieval_status: extraData?.fees_retrieval_status || 'not_attempted',
            is_test: extraData?.is_test || false,
            recommendations: [
                extraData?.stripe_payment_intent
                    ? 'Payment intent found - can trigger manual refresh'
                    : 'No payment intent - cannot retrieve fees',
                extraData?.stripe_actual_fees?.source === 'charge_lookup'
                    ? 'Using fallback data - wait for balance transaction webhook'
                    : 'Fee data should be complete'
            ]
        });
    },
    /**
     * POST /api/markket/stripe-webhook
     * Dedicated webhook endpoint with raw body handling
     */
    async stripeWebhook(ctx) {
        const signature = ctx.request.headers['stripe-signature'];
        const rawBody = ctx.request.body[Symbol.for('unparsedBody')]
            || ctx.request.body[Symbol.for('rawBody')]
            || ctx.req; // Last resort: read from Node req stream
        console.log('[STRIPE_WEBHOOK] Received webhook', {
            hasSignature: !!signature,
            rawBodySymbol: !!ctx.request.body[Symbol.for('unparsedBody')],
            hasReq: !!ctx.req,
        });
        // If Symbol.for doesn't work, read raw stream
        if (!ctx.request.body[Symbol.for('unparsedBody')]) {
            return ctx.badRequest('Raw body not available - check middleware config');
        }
        const body = JSON.parse(rawBody.toString());
        const is_test = !!body.data?.object?.id?.match(/_(test_|live_)/);
        const event = (0, stripe_1.verifyStripeWebhook)(signature, rawBody, is_test);
        if (!event) {
            console.error('[STRIPE_WEBHOOK] Verification failed');
            return ctx.badRequest('Invalid signature');
        }
        // Route to appropriate handler based on event type
        console.log('[STRIPE_WEBHOOK] Processing event:', event.type);
        // Handle charge.succeeded, etc.
        // ... your existing webhook logic ...
        return ctx.send({ received: true });
    },
    /**
     * PUT /api/markket/user
     * Update the authenticated user's own profile fields.
     * Only whitelisted fields are accepted — role, email, password, blocked
     * and other sensitive fields are always ignored.
     */
    async updateUser(ctx) {
        const authUser = ctx.state?.user;
        if (!authUser?.id) {
            return ctx.unauthorized('Authentication required');
        }
        const ALLOWED_FIELDS = ['displayName', 'bio', 'phone', 'preferredChannel'];
        const body = ctx.request.body || {};
        const updates = {};
        for (const field of ALLOWED_FIELDS) {
            if (Object.prototype.hasOwnProperty.call(body, field)) {
                updates[field] = body[field];
            }
        }
        if (Object.keys(updates).length === 0) {
            return ctx.badRequest('No valid fields provided');
        }
        try {
            const updated = await strapi
                .plugin('users-permissions')
                .service('user')
                .edit(authUser.id, updates);
            console.log('[MARKKET] User profile updated');
            return ctx.send({
                id: updated.id,
                documentId: updated.documentId,
                username: updated.username,
                email: updated.email,
                displayName: updated.displayName,
                bio: updated.bio,
                phone: updated.phone,
                preferredChannel: updated.preferredChannel,
            });
        }
        catch (error) {
            console.error('[MARKKET] User update failed:', error.message);
            return ctx.internalServerError('Failed to update user profile');
        }
    },
}));
