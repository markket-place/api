"use strict";
/**
 * subscriber service
 */
Object.defineProperty(exports, "__esModule", { value: true });
const strapi_1 = require("@strapi/strapi");
const encryption_1 = require("../../../services/encryption");
const sendgrid_marketing_1 = require("../../../services/sendgrid-marketing");
const sendgrid_email_templates_1 = require("../../../services/sendgrid-email-templates");
function normalizeEmail(value) {
    return String(value || '').trim().toLowerCase();
}
function buildDefaultListSlug(storeDocumentId) {
    return `store-${storeDocumentId}-all`.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 80);
}
function isWelcomeEmailEnabled(store) {
    const newsletterSettings = store?.settings?.newsletter_settings || {};
    // Preferred flag names for flexibility during rollout.
    // TODO(newsletter-phase-2): Standardize on one schema key in store-setting (e.g. newsletter_settings.welcome_email_enabled).
    if (newsletterSettings?.welcome_email_enabled === false) {
        return false;
    }
    if (newsletterSettings?.send_welcome_email === false) {
        return false;
    }
    return true;
}
async function findSendGridExtensionForStore(strapi, storeDocumentId) {
    const store = await strapi.documents('api::store.store').findOne({
        documentId: storeDocumentId,
        populate: ['extensions']
    });
    if (!store?.extensions?.length) {
        return null;
    }
    return store.extensions.find((ext) => ext?.is_active !== false && String(ext?.key || '').includes('sendgrid')) || null;
}
function resolveSendGridCredentialsForNewsletter(extension) {
    // TODO(newsletter-phase-2): Re-introduce store-level credential strategy for business tiers/UX.
    // Current behavior is intentionally env-first for rollout stability.
    // Future direction:
    // - Read store setting/flag (e.g. settings.newsletter_settings.use_store_credentials)
    // - If true and extension credentials exist, prefer store credentials
    // - Otherwise use platform default SENDGRID_API_KEY
    if (process.env.SENDGRID_API_KEY) {
        return {
            api_key: '',
            use_default: true
        };
    }
    if (extension?.credentials) {
        return (0, encryption_1.decryptCredentials)(extension.credentials);
    }
    return null;
}
/**
 * TODO(newsletter-phase-1): Service responsibilities
 * - resolve store + list context using documentId (never slug)
 * - upsert subscriber-list-membership records
 * - call sendgrid-marketing service abstraction
 * - track sync status transitions: pending -> synced|failed
 * - support manual re-sync for a subscriber or a specific list
 */
exports.default = strapi_1.factories.createCoreService('api::subscriber.subscriber', ({ strapi }) => ({
    async subscribeAndQueueSync(input) {
        // TODO(newsletter-phase-2): Move subscribe ingress to browser -> Next.js tokenized endpoint -> Strapi.
        // Current phase keeps browser -> Strapi unchanged to avoid client breaking changes.
        const subscriberDocuments = strapi.documents('api::subscriber.subscriber');
        const listDocuments = strapi.documents('api::subscriber.subscriber-list');
        const membershipDocuments = strapi.documents('api::subscriber.subscriber-list-membership');
        const email = normalizeEmail(input?.email);
        const storeDocumentId = String(input?.storeDocumentId || '').trim();
        if (!email || !storeDocumentId) {
            return {
                success: false,
                message: 'email and storeDocumentId are required',
                error: 'missing_required_fields'
            };
        }
        const existingSubscribers = await subscriberDocuments.findMany({
            filters: { Email: { $eqi: email } },
            populate: ['stores', 'lists'],
            limit: 1
        });
        let subscriber = existingSubscribers?.[0] || null;
        if (!subscriber) {
            subscriber = await subscriberDocuments.create({
                data: {
                    email,
                    is_active: true,
                    stores: [storeDocumentId],
                    sync_status: 'pending'
                },
                status: 'published',
                populate: ['stores', 'lists']
            });
        }
        else {
            const existingStoreIds = (subscriber.stores || []).map((store) => store.documentId).filter(Boolean);
            const nextStoreIds = Array.from(new Set([...existingStoreIds, storeDocumentId]));
            subscriber = await subscriberDocuments.update({
                documentId: subscriber.documentId,
                data: {
                    is_active: true,
                    stores: nextStoreIds,
                    sync_status: 'pending',
                    unsubscribed_at: null
                },
                status: 'published',
                populate: ['stores', 'lists']
            });
        }
        const existingLists = await listDocuments.findMany({
            filters: {
                store: { documentId: { $eq: storeDocumentId } },
                is_default: { $eq: true },
                is_active: { $eq: true }
            },
            limit: 1,
            populate: ['store']
        });
        let targetList = existingLists?.[0] || null;
        if (!targetList) {
            targetList = await listDocuments.create({
                data: {
                    name: 'All Subscribers',
                    slug: buildDefaultListSlug(storeDocumentId),
                    list_type: 'default',
                    is_default: true,
                    store: storeDocumentId,
                    is_active: true,
                    sync_status: 'pending'
                },
                status: 'published'
            });
        }
        const existingMembership = await membershipDocuments.findMany({
            filters: {
                subscriber: { documentId: { $eq: subscriber.documentId } },
                list: { documentId: { $eq: targetList.documentId } }
            },
            limit: 1
        });
        if (!existingMembership?.length) {
            await membershipDocuments.create({
                data: {
                    subscriber: subscriber.documentId,
                    list: targetList.documentId,
                    membership_status: 'subscribed',
                    subscribed_at: new Date().toISOString(),
                    source: input?.source || 'api_subscribe',
                    last_synced_at: null
                }
            });
        }
        else {
            await membershipDocuments.update({
                documentId: existingMembership[0].documentId,
                data: {
                    status: 'subscribed',
                    unsubscribed_at: null,
                    unsubscribe_reason: null
                }
            });
        }
        const queueAsyncSyncRetry = () => setImmediate(async () => {
            try {
                await strapi.service('api::subscriber.subscriber').syncSubscriberToSendGrid({
                    subscriberDocumentId: subscriber.documentId,
                    storeDocumentId,
                    skipWelcomeEmail: true
                });
            }
            catch (error) {
                console.error('[SUBSCRIBER_SYNC] async sync failed:', error.message);
            }
        });
        const syncImmediately = input?.syncImmediately !== false;
        if (syncImmediately) {
            try {
                console.log('[SUBSCRIBER_SYNC] immediate sync start', {
                    subscriberDocumentId: subscriber.documentId,
                    storeDocumentId
                });
                const syncResult = await strapi.service('api::subscriber.subscriber').syncSubscriberToSendGrid({
                    subscriberDocumentId: subscriber.documentId,
                    storeDocumentId
                });
                console.log('[SUBSCRIBER_SYNC] immediate sync result', {
                    subscriberDocumentId: subscriber.documentId,
                    storeDocumentId,
                    success: !!syncResult?.success,
                    stage: syncResult?.stage || null,
                    error: syncResult?.error || null,
                    message: syncResult?.message || null
                });
                if (syncResult?.success) {
                    return {
                        success: true,
                        message: 'Subscriber saved and synced to SendGrid',
                        data: {
                            subscriberDocumentId: subscriber.documentId,
                            email: subscriber.Email,
                            storeDocumentId,
                            listDocumentId: targetList.documentId,
                            sync_status: 'synced',
                            sendgrid_sync: {
                                success: true,
                                sendgrid_list_id: syncResult?.data?.sendgrid_list_id,
                                sendgrid_contact_id: syncResult?.data?.sendgrid_contact_id,
                                jobId: syncResult?.data?.jobId || null
                            },
                            transactional_welcome: syncResult?.data?.transactional_welcome || null
                        }
                    };
                }
                queueAsyncSyncRetry();
                return {
                    success: true,
                    message: 'Subscriber saved, SendGrid sync failed, retry queued',
                    data: {
                        subscriberDocumentId: subscriber.documentId,
                        email: subscriber.Email,
                        storeDocumentId,
                        listDocumentId: targetList.documentId,
                        sync_status: 'failed',
                        sync_stage: syncResult?.stage || 'unknown',
                        sync_error_code: syncResult?.error || 'sync_failed',
                        sync_error_message: syncResult?.message || 'SendGrid sync failed',
                        sendgrid_sync: {
                            success: false,
                            stage: syncResult?.stage || 'unknown',
                            error: syncResult?.error || syncResult?.message || 'sync_failed',
                            retry_queued: true
                        },
                        transactional_welcome: syncResult?.data?.transactional_welcome || null
                    }
                };
            }
            catch (error) {
                console.warn('[SUBSCRIBER_SYNC] immediate sync exception', {
                    subscriberDocumentId: subscriber.documentId,
                    storeDocumentId,
                    error: error?.message || 'unknown_error'
                });
                queueAsyncSyncRetry();
                return {
                    success: true,
                    message: 'Subscriber saved, immediate SendGrid sync failed unexpectedly, retry queued',
                    data: {
                        subscriberDocumentId: subscriber.documentId,
                        email: subscriber.Email,
                        storeDocumentId,
                        listDocumentId: targetList.documentId,
                        sync_status: 'pending',
                        sync_stage: 'exception',
                        sync_error_code: 'unexpected_sync_error',
                        sync_error_message: error?.message || 'Immediate sync threw before completing',
                        sendgrid_sync: {
                            success: false,
                            stage: 'exception',
                            error: error?.message || 'unexpected_sync_error',
                            retry_queued: true
                        }
                    }
                };
            }
        }
        queueAsyncSyncRetry();
        return {
            success: true,
            message: 'Subscriber saved and sync queued',
            data: {
                subscriberDocumentId: subscriber.documentId,
                email: subscriber.Email,
                storeDocumentId,
                listDocumentId: targetList.documentId,
                sync_status: 'pending'
            }
        };
    },
    async syncSubscriberToSendGrid(input) {
        const subscriberDocuments = strapi.documents('api::subscriber.subscriber');
        const listDocuments = strapi.documents('api::subscriber.subscriber-list');
        const membershipDocuments = strapi.documents('api::subscriber.subscriber-list-membership');
        const subscriberDocumentId = String(input?.subscriberDocumentId || '').trim();
        const storeDocumentId = String(input?.storeDocumentId || '').trim();
        const skipWelcomeEmail = input?.skipWelcomeEmail === true;
        console.log('[SUBSCRIBER_SYNC] syncSubscriberToSendGrid start', {
            subscriberDocumentId,
            storeDocumentId,
            skipWelcomeEmail
        });
        if (!subscriberDocumentId || !storeDocumentId) {
            console.warn('[SUBSCRIBER_SYNC] missing required sync input', {
                subscriberDocumentId,
                storeDocumentId
            });
            return {
                success: false,
                stage: 'validate_input',
                message: 'subscriberDocumentId and storeDocumentId are required',
                error: 'missing_required_fields'
            };
        }
        const subscriber = await subscriberDocuments.findOne({
            documentId: subscriberDocumentId,
            populate: ['stores', 'lists']
        });
        if (!subscriber) {
            console.warn('[SUBSCRIBER_SYNC] subscriber not found for sync', {
                subscriberDocumentId,
                storeDocumentId
            });
            return {
                success: false,
                stage: 'load_subscriber',
                message: 'Subscriber not found',
                error: 'subscriber_not_found'
            };
        }
        const lists = await listDocuments.findMany({
            filters: {
                store: { documentId: { $eq: storeDocumentId } },
                is_default: { $eq: true },
                is_active: { $eq: true }
            },
            limit: 1,
            populate: ['store']
        });
        const targetList = lists?.[0];
        if (!targetList) {
            console.warn('[SUBSCRIBER_SYNC] default list not found for store', {
                subscriberDocumentId,
                storeDocumentId
            });
            return {
                success: false,
                stage: 'resolve_default_list',
                message: 'Default subscriber list not found for store',
                error: 'store_default_list_not_found'
            };
        }
        const extension = await findSendGridExtensionForStore(strapi, storeDocumentId);
        const credentials = resolveSendGridCredentialsForNewsletter(extension);
        const configuredDefaultListId = String(extension?.config?.default_list_id || '').trim();
        const preferredExistingListId = targetList.sendgrid_list_id || configuredDefaultListId || undefined;
        const store = await strapi.documents('api::store.store').findOne({
            documentId: storeDocumentId,
            populate: ['favicon', 'settings']
        });
        const sendTransactionalWelcome = async () => {
            const toEmail = normalizeEmail(subscriber.Email);
            const shouldSendWelcome = isWelcomeEmailEnabled(store);
            if (!shouldSendWelcome) {
                console.log('[SUBSCRIBER_SYNC] welcome email skipped by store setting', {
                    storeDocumentId,
                    subscriberDocumentId
                });
                return {
                    attempted: false,
                    success: false,
                    skipped: true,
                    reason: 'store_setting_disabled',
                    messageId: null,
                    error: null
                };
            }
            const supportEmail = process.env.SENDGRID_REPLY_TO_EMAIL || 'support@markket.place';
            const replyToEmail = store?.settings?.reply_to_email || supportEmail;
            const welcomeHtml = (0, sendgrid_email_templates_1.buildWelcomeEmailHtml)({
                storeName: store?.title || 'Markkët',
                storeDomain: store?.settings?.domain || 'https://markket.place',
                storeLogoUrl: store?.favicon?.url,
                welcomeMessage: store?.settings?.welcome_email_text || 'Thanks for subscribing.',
                supportEmail,
                unsubscribeUrl: `https://markket.place/${store?.slug || ''}/subscription?code=${subscriberDocumentId}`,
            });
            const welcomeResult = await (0, sendgrid_marketing_1.sendWelcomeEmail)({
                credentials,
                toEmail,
                subject: `Welcome to ${store?.title || 'Markkët'}`,
                htmlContent: welcomeHtml,
                fromEmail: extension?.config?.from_email,
                fromName: extension?.config?.from_name,
                senderId: extension?.config?.sender_id,
                replyToEmail
            });
            if (!welcomeResult.success) {
                console.warn('[SUBSCRIBER_SYNC] welcome email send failed (non-blocking)', {
                    storeDocumentId,
                    subscriberDocumentId,
                    toEmail,
                    error: welcomeResult.error
                });
            }
            else {
                console.log('[SUBSCRIBER_SYNC] welcome email accepted', {
                    storeDocumentId,
                    subscriberDocumentId,
                    toEmail,
                    messageId: welcomeResult.messageId || null
                });
            }
            return {
                attempted: true,
                success: !!welcomeResult.success,
                skipped: false,
                reason: null,
                messageId: welcomeResult.messageId || null,
                error: welcomeResult.error || null
            };
        };
        if (!credentials) {
            console.warn('[SUBSCRIBER_SYNC] credentials missing', {
                subscriberDocumentId,
                storeDocumentId,
                hasSendGridExtension: !!extension,
                hasEnvApiKey: !!process.env.SENDGRID_API_KEY,
                extensionKey: extension?.key || null
            });
            await subscriberDocuments.update({
                documentId: subscriberDocumentId,
                data: {
                    sync_status: 'failed',
                    last_synced_at: new Date().toISOString()
                },
                status: 'published'
            });
            return {
                success: false,
                stage: 'resolve_credentials',
                message: 'SendGrid credentials not configured (env or extension)',
                error: 'missing_sendgrid_credentials'
            };
        }
        const ensuredList = await (0, sendgrid_marketing_1.ensureStoreDefaultSendGridList)({
            credentials,
            storeDocumentId,
            existingListId: preferredExistingListId
        });
        console.log('[SUBSCRIBER_SYNC] ensure list input', {
            subscriberDocumentId,
            storeDocumentId,
            localListId: targetList.sendgrid_list_id || null,
            extensionDefaultListId: configuredDefaultListId || null,
            usingExistingListId: preferredExistingListId || null
        });
        if (!ensuredList.success || !ensuredList.listId) {
            console.warn('[SUBSCRIBER_SYNC] ensure list failed', {
                subscriberDocumentId,
                storeDocumentId,
                error: ensuredList.error || null,
                message: ensuredList.message || null
            });
            await subscriberDocuments.update({
                documentId: subscriberDocumentId,
                data: {
                    sync_status: 'failed',
                    last_synced_at: new Date().toISOString()
                },
                status: 'published'
            });
            const transactionalWelcome = skipWelcomeEmail ? { attempted: false, skipped: true, reason: 'retry', success: false, messageId: null, error: null } : await sendTransactionalWelcome();
            return {
                success: false,
                stage: 'ensure_list',
                message: 'Failed to ensure SendGrid list',
                error: ensuredList.error || 'ensure_list_failed',
                data: {
                    subscriberDocumentId,
                    storeDocumentId,
                    listDocumentId: targetList.documentId,
                    sync_status: 'failed',
                    transactional_welcome: transactionalWelcome
                }
            };
        }
        await listDocuments.update({
            documentId: targetList.documentId,
            data: {
                sendgrid_list_id: ensuredList.listId,
                sendgrid_list_name: ensuredList.listName,
                sync_status: 'synced',
                last_synced_at: new Date().toISOString()
            },
            status: 'published'
        });
        const upsert = await (0, sendgrid_marketing_1.upsertContactToList)({
            credentials,
            listId: ensuredList.listId,
            email: normalizeEmail(subscriber.Email)
        });
        if (!upsert.success) {
            console.warn('[SUBSCRIBER_SYNC] contact upsert failed', {
                subscriberDocumentId,
                storeDocumentId,
                listId: ensuredList.listId,
                error: upsert.error || null,
                message: upsert.message || null
            });
        }
        const transactionalWelcome = skipWelcomeEmail ? { attempted: false, skipped: true, reason: 'retry', success: false, messageId: null, error: null } : await sendTransactionalWelcome();
        const membershipRows = await membershipDocuments.findMany({
            filters: {
                subscriber: { documentId: { $eq: subscriberDocumentId } },
                list: { documentId: { $eq: targetList.documentId } }
            },
            limit: 1
        });
        const syncedAt = new Date().toISOString();
        const syncStatus = upsert.success ? 'synced' : 'failed';
        await subscriberDocuments.update({
            documentId: subscriberDocumentId,
            data: {
                sync_status: syncStatus,
                sendgrid_contact_id: upsert.contactId || subscriber.sendgrid_contact_id || null,
                sendgrid_list_ids: upsert.success
                    ? Array.from(new Set([...(subscriber.sendgrid_list_ids || []), ensuredList.listId]))
                    : (subscriber.sendgrid_list_ids || []),
                last_synced_at: syncedAt
            },
            status: 'published'
        });
        if (membershipRows?.length) {
            await membershipDocuments.update({
                documentId: membershipRows[0].documentId,
                data: {
                    membership_status: upsert.success ? 'subscribed' : 'invalid',
                    sendgrid_contact_id: upsert.contactId || membershipRows[0].sendgrid_contact_id || null,
                    last_synced_at: syncedAt
                }
            });
        }
        return {
            success: upsert.success,
            stage: upsert.success ? 'completed' : 'upsert_contact',
            message: upsert.success ? 'Subscriber synced to SendGrid' : 'Subscriber sync failed',
            data: {
                subscriberDocumentId,
                storeDocumentId,
                listDocumentId: targetList.documentId,
                sendgrid_list_id: ensuredList.listId,
                sendgrid_contact_id: upsert.contactId,
                sync_status: syncStatus,
                jobId: upsert.jobId,
                transactional_welcome: transactionalWelcome
            },
            error: upsert.error
        };
    },
    async unsubscribeFromStore(input) {
        const subscriberDocuments = strapi.documents('api::subscriber.subscriber');
        const membershipDocuments = strapi.documents('api::subscriber.subscriber-list-membership');
        const listDocuments = strapi.documents('api::subscriber.subscriber-list');
        const email = normalizeEmail(input?.email);
        const storeDocumentId = String(input?.storeDocumentId || '').trim();
        if (!email || !storeDocumentId) {
            return { success: false, message: 'email and storeDocumentId are required', error: 'missing_required_fields' };
        }
        const existing = await subscriberDocuments.findMany({
            filters: { Email: { $eqi: email } },
            populate: ['stores'],
            limit: 1,
        });
        const subscriber = existing?.[0];
        if (!subscriber) {
            // Treat as success — nothing to unsubscribe.
            return { success: true, message: 'No subscription found', data: { email, storeDocumentId } };
        }
        const now = new Date().toISOString();
        const remainingStoreIds = (subscriber.stores || [])
            .map((s) => s.documentId)
            .filter((id) => id && id !== storeDocumentId);
        await subscriberDocuments.update({
            documentId: subscriber.documentId,
            data: {
                stores: remainingStoreIds,
                sync_status: remainingStoreIds.length === 0 ? 'unsubscribed' : subscriber.sync_status,
                unsubscribed_at: now,
                is_active: remainingStoreIds.length > 0,
            },
            status: 'published',
        });
        // Mark all memberships for this store's lists as unsubscribed.
        const storeLists = await listDocuments.findMany({
            filters: { store: { documentId: { $eq: storeDocumentId } } },
            limit: 100,
        });
        if (storeLists.length > 0) {
            const listIds = storeLists.map((l) => l.documentId).filter(Boolean);
            const memberships = await membershipDocuments.findMany({
                filters: {
                    subscriber: { documentId: { $eq: subscriber.documentId } },
                    list: { documentId: { $in: listIds } },
                    membership_status: { $ne: 'unsubscribed' },
                },
                limit: 200,
            });
            for (const membership of memberships) {
                await membershipDocuments.update({
                    documentId: membership.documentId,
                    data: { membership_status: 'unsubscribed', unsubscribed_at: now, unsubscribe_reason: 'user_request' },
                });
            }
        }
        // Best-effort SendGrid removal — fire and forget, no credential errors surface to client.
        setImmediate(async () => {
            try {
                const extension = await findSendGridExtensionForStore(strapi, storeDocumentId);
                const credentials = resolveSendGridCredentialsForNewsletter(extension);
                if (!credentials)
                    return;
                const apiKey = credentials.use_default
                    ? process.env.SENDGRID_API_KEY
                    : credentials.api_key;
                if (!apiKey)
                    return;
                // Find contact ID in SendGrid by email and remove from all store lists.
                const searchRes = await fetch(`https://api.sendgrid.com/v3/marketing/contacts/search/emails`, {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ emails: [email] }),
                });
                if (!searchRes.ok)
                    return;
                const searchData = await searchRes.json();
                const contactId = searchData?.result?.[email]?.contact?.id;
                if (!contactId)
                    return;
                const listDocumentsInner = strapi.documents('api::subscriber.subscriber-list');
                const storeListsInner = await listDocumentsInner.findMany({
                    filters: { store: { documentId: { $eq: storeDocumentId } }, sendgrid_list_id: { $notNull: true } },
                    limit: 50,
                });
                for (const list of storeListsInner) {
                    if (!list.sendgrid_list_id)
                        continue;
                    await fetch(`https://api.sendgrid.com/v3/marketing/lists/${list.sendgrid_list_id}/contacts?contact_ids=${contactId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${apiKey}` } });
                }
                console.log('[SUBSCRIBER_UNSUB] SendGrid removal complete', { email, storeDocumentId });
            }
            catch (err) {
                console.warn('[SUBSCRIBER_UNSUB] SendGrid removal failed (non-blocking):', err.message);
            }
        });
        return {
            success: true,
            message: 'Unsubscribed successfully',
            data: { email, storeDocumentId, unsubscribed_at: now },
        };
    },
    async getSubscriberSyncStatus(subscriberDocumentId) {
        const subscriberDocuments = strapi.documents('api::subscriber.subscriber');
        const membershipDocuments = strapi.documents('api::subscriber.subscriber-list-membership');
        const documentId = String(subscriberDocumentId || '').trim();
        if (!documentId) {
            return {
                success: false,
                message: 'subscriberDocumentId is required',
                error: 'missing_required_fields'
            };
        }
        const subscriber = await subscriberDocuments.findOne({
            documentId,
            populate: ['stores', 'lists']
        });
        if (!subscriber) {
            return {
                success: false,
                message: 'Subscriber not found',
                error: 'subscriber_not_found'
            };
        }
        const memberships = await membershipDocuments.findMany({
            filters: {
                subscriber: { documentId: { $eq: documentId } }
            },
            populate: ['list']
        });
        return {
            success: true,
            data: {
                subscriber: {
                    documentId: subscriber.documentId,
                    email: subscriber.Email,
                    sync_status: subscriber.sync_status,
                    sendgrid_contact_id: subscriber.sendgrid_contact_id,
                    sendgrid_list_ids: subscriber.sendgrid_list_ids || [],
                    last_synced_at: subscriber.last_synced_at
                },
                memberships: memberships.map((membership) => ({
                    documentId: membership.documentId,
                    membership_status: membership.membership_status,
                    subscribed_at: membership.subscribed_at,
                    unsubscribed_at: membership.unsubscribed_at,
                    sendgrid_contact_id: membership.sendgrid_contact_id,
                    last_synced_at: membership.last_synced_at,
                    list: membership.list ? {
                        documentId: membership.list.documentId,
                        name: membership.list.name,
                        sendgrid_list_id: membership.list.sendgrid_list_id
                    } : null
                }))
            }
        };
    }
}));
/**
 * TODO(newsletter-phase-1): Planned service methods (to implement)
 * - subscribeAndQueueSync(input)
 * - getSubscriberSyncStatus(subscriberDocumentId)
 * - triggerSubscriberResync(subscriberDocumentId, options)
 * - syncSubscriberToSendGrid(subscriberDocumentId, options)
 */
