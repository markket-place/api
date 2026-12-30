"use strict";
/**
 * CRM orchestration + third-party placeholders
 * Keep third-party calls centralized so controllers remain thin.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.getIntegrationPlan = getIntegrationPlan;
exports.syncStripeConnectStatus = syncStripeConnectStatus;
exports.createStripeConnectLink = createStripeConnectLink;
exports.createStripeConnectDashboardLink = createStripeConnectDashboardLink;
exports.placeholderCreateStripeConnectOnboardingLink = placeholderCreateStripeConnectOnboardingLink;
exports.placeholderSyncSubscriber = placeholderSyncSubscriber;
exports.placeholderSendNewsletter = placeholderSendNewsletter;
const stripe_1 = require("../../../services/stripe");
const DEFAULT_CONNECT_DASHBOARD_URL = 'https://markket.place/tienda/crm';
const INTEGRATION_REQUIREMENTS = {
    stripeConnect: {
        sdk: 'stripe',
        api: 'https://docs.stripe.com/connect',
        env: ['STRIPE_SECRET_KEY'],
        notes: 'Use Account Links for onboarding and account sessions for dashboard access.',
    },
    sendgridMarketing: {
        sdk: '@sendgrid/client',
        api: 'https://docs.sendgrid.com/api-reference',
        env: ['SENDGRID_API_KEY'],
        notes: 'Use Marketing Contacts + Single Sends APIs.',
    },
    sendgridMail: {
        sdk: '@sendgrid/mail',
        api: 'https://docs.sendgrid.com/for-developers/sending-email/quickstart-nodejs',
        env: ['SENDGRID_API_KEY', 'SENDGRID_FROM_EMAIL'],
        notes: 'Transactional fallback for targeted sends.',
    },
    customerData: {
        sdk: 'none',
        env: [],
        notes: 'Computed from order + subscriber data in Strapi.',
    },
};
function getIntegrationPlan() {
    return INTEGRATION_REQUIREMENTS;
}
function pickStripeClient(stripeTest) {
    return (0, stripe_1.getStripeClient)(Boolean(stripeTest));
}
function isNonEmptyString(value) {
    return typeof value === 'string' && value.trim().length > 0;
}
function toAbsoluteUrl(value) {
    if (!isNonEmptyString(value)) {
        return null;
    }
    const raw = value.trim();
    const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
        return new URL(withProtocol).toString();
    }
    catch (_error) {
        return null;
    }
}
function appendQueryParam(input, key, value) {
    const url = new URL(input);
    url.searchParams.set(key, value);
    return url.toString();
}
function buildDefaultStripeUrls(store) {
    const dashboardFromSettings = toAbsoluteUrl(store?.settings?.dashboard_url || '');
    const domainFromSettings = toAbsoluteUrl(store?.settings?.domain || '');
    let dashboardUrl = dashboardFromSettings;
    if (!dashboardUrl && domainFromSettings) {
        dashboardUrl = new URL('/tienda/crm', domainFromSettings).toString();
    }
    if (!dashboardUrl) {
        dashboardUrl = DEFAULT_CONNECT_DASHBOARD_URL;
    }
    dashboardUrl = appendQueryParam(dashboardUrl, 'store', String(store.documentId || ''));
    return {
        dashboardUrl,
        refreshUrl: appendQueryParam(dashboardUrl, 'stripe_connect', 'refresh'),
        returnUrl: appendQueryParam(dashboardUrl, 'stripe_connect', 'return'),
    };
}
async function getStoreByDocumentId(storeDocumentId) {
    const normalized = String(storeDocumentId || '').trim();
    if (!normalized) {
        return null;
    }
    return strapi.documents('api::store.store').findOne({
        documentId: normalized,
        populate: ['settings', 'owner'],
    });
}
async function persistStoreSettingMeta(store, metaPatch) {
    const nextMeta = {
        ...(store?.settings?.meta || {}),
        ...metaPatch,
    };
    if (store?.settings?.documentId) {
        return strapi.documents('api::store.store-setting').update({
            documentId: store.settings.documentId,
            data: { meta: nextMeta },
        });
    }
    return strapi.documents('api::store.store-setting').create({
        data: {
            store: store.documentId,
            meta: nextMeta,
        },
    });
}
async function persistStripeAccountReference(store, accountId) {
    if (!isNonEmptyString(accountId)) {
        return;
    }
    if (store?.stripe_customer_id !== accountId) {
        await strapi.documents('api::store.store').update({
            documentId: store.documentId,
            data: { stripe_customer_id: accountId },
        });
    }
    await persistStoreSettingMeta(store, {
        stripe_connect_account_id: accountId,
    });
}
function classifyStripeStatus(payload) {
    if (!payload.accountId) {
        return 'not_connected';
    }
    if (payload.chargesEnabled && payload.payoutsEnabled) {
        return 'active';
    }
    if (payload.disabledReason || payload.requirementsPastDue.length > 0) {
        return 'restricted';
    }
    if (payload.requirementsDue.length > 0) {
        return 'pending';
    }
    return 'pending';
}
function getStoredStripeConnectStatus(store) {
    const meta = store?.settings?.meta || {};
    const accountId = isNonEmptyString(store?.stripe_customer_id)
        ? store.stripe_customer_id
        : isNonEmptyString(meta?.stripe_connect_account_id)
            ? meta.stripe_connect_account_id
            : null;
    const requirementsDue = Array.isArray(meta?.stripe_connect_requirements_due)
        ? meta.stripe_connect_requirements_due.filter((entry) => isNonEmptyString(entry)).map((entry) => entry.trim())
        : [];
    const requirementsPastDue = Array.isArray(meta?.stripe_connect_requirements_past_due)
        ? meta.stripe_connect_requirements_past_due.filter((entry) => isNonEmptyString(entry)).map((entry) => entry.trim())
        : [];
    const disabledReason = isNonEmptyString(meta?.stripe_connect_disabled_reason)
        ? meta.stripe_connect_disabled_reason.trim()
        : null;
    const chargesEnabled = !!meta?.stripe_connect_charges_enabled;
    const payoutsEnabled = !!meta?.stripe_connect_payouts_enabled;
    return {
        account_id: accountId,
        onboarding_completed: !!meta?.stripe_connect_onboarding_completed,
        details_submitted: !!meta?.stripe_connect_details_submitted,
        charges_enabled: chargesEnabled,
        payouts_enabled: payoutsEnabled,
        requirements_due: requirementsDue,
        requirements_past_due: requirementsPastDue,
        disabled_reason: disabledReason,
        status: classifyStripeStatus({
            accountId,
            chargesEnabled,
            payoutsEnabled,
            requirementsDue,
            requirementsPastDue,
            disabledReason,
        }),
        source: accountId ? 'store.settings.meta' : 'placeholder',
        last_synced_at: isNonEmptyString(meta?.stripe_connect_last_synced_at)
            ? meta.stripe_connect_last_synced_at
            : null,
    };
}
async function ensureConnectedAccount(input) {
    const { store, stripe } = input;
    if (isNonEmptyString(store?.stripe_customer_id)) {
        return {
            accountId: store.stripe_customer_id,
            created: false,
        };
    }
    const country = isNonEmptyString(input.country) ? input.country.trim().toUpperCase() : 'US';
    const account = await stripe.accounts.create({
        type: 'express',
        country,
        email: isNonEmptyString(store?.owner?.email) ? store.owner.email.trim() : undefined,
        capabilities: {
            card_payments: { requested: true },
            transfers: { requested: true },
        },
        metadata: {
            store_document_id: String(store.documentId || ''),
            store_slug: String(store.slug || ''),
        },
    });
    await persistStripeAccountReference(store, account.id);
    return {
        accountId: account.id,
        created: true,
    };
}
async function syncStripeConnectStatus(input) {
    const store = await getStoreByDocumentId(input.storeDocumentId);
    if (!store) {
        return {
            ok: false,
            data: {
                account_id: null,
                onboarding_completed: false,
                details_submitted: false,
                charges_enabled: false,
                payouts_enabled: false,
                requirements_due: [],
                requirements_past_due: [],
                disabled_reason: null,
                status: 'not_connected',
                source: 'placeholder',
                last_synced_at: null,
            },
            reason: 'Store not found',
        };
    }
    const accountId = isNonEmptyString(store.stripe_customer_id)
        ? store.stripe_customer_id
        : null;
    if (!accountId) {
        return {
            ok: true,
            data: getStoredStripeConnectStatus(store),
        };
    }
    const stripe = pickStripeClient(input.stripeTest);
    if (!stripe) {
        return {
            ok: true,
            data: getStoredStripeConnectStatus(store),
            reason: 'Stripe client not configured; falling back to stored status',
        };
    }
    try {
        const account = await stripe.accounts.retrieve(accountId);
        const requirementsDue = Array.isArray(account?.requirements?.currently_due)
            ? account.requirements.currently_due
            : [];
        const requirementsPastDue = Array.isArray(account?.requirements?.past_due)
            ? account.requirements.past_due
            : [];
        const disabledReason = isNonEmptyString(account?.requirements?.disabled_reason)
            ? account.requirements.disabled_reason
            : null;
        const lastSyncedAt = new Date().toISOString();
        const chargesEnabled = !!account?.charges_enabled;
        const payoutsEnabled = !!account?.payouts_enabled;
        const detailsSubmitted = !!account?.details_submitted;
        const onboardingCompleted = detailsSubmitted && chargesEnabled && payoutsEnabled;
        const status = classifyStripeStatus({
            accountId,
            chargesEnabled,
            payoutsEnabled,
            requirementsDue,
            requirementsPastDue,
            disabledReason,
        });
        await persistStoreSettingMeta(store, {
            stripe_connect_account_id: accountId,
            stripe_connect_onboarding_completed: onboardingCompleted,
            stripe_connect_details_submitted: detailsSubmitted,
            stripe_connect_charges_enabled: chargesEnabled,
            stripe_connect_payouts_enabled: payoutsEnabled,
            stripe_connect_requirements_due: requirementsDue,
            stripe_connect_requirements_past_due: requirementsPastDue,
            stripe_connect_disabled_reason: disabledReason,
            stripe_connect_last_synced_at: lastSyncedAt,
        });
        return {
            ok: true,
            data: {
                account_id: accountId,
                onboarding_completed: onboardingCompleted,
                details_submitted: detailsSubmitted,
                charges_enabled: chargesEnabled,
                payouts_enabled: payoutsEnabled,
                requirements_due: requirementsDue,
                requirements_past_due: requirementsPastDue,
                disabled_reason: disabledReason,
                status,
                source: 'live_stripe',
                last_synced_at: lastSyncedAt,
            },
        };
    }
    catch (error) {
        return {
            ok: true,
            data: getStoredStripeConnectStatus(store),
            reason: error?.message || 'Stripe account fetch failed; falling back to stored status',
        };
    }
}
async function createStripeConnectLink(input) {
    const store = await getStoreByDocumentId(input.storeDocumentId);
    if (!store) {
        return {
            ok: false,
            action: 'stripe.connect.link.create',
            reason: 'Store not found',
            required: INTEGRATION_REQUIREMENTS.stripeConnect,
        };
    }
    const stripe = pickStripeClient(input.stripeTest);
    if (!stripe) {
        return {
            ok: false,
            action: 'stripe.connect.link.create',
            reason: 'Stripe client is not configured',
            required: INTEGRATION_REQUIREMENTS.stripeConnect,
        };
    }
    const defaults = buildDefaultStripeUrls(store);
    const refreshUrl = toAbsoluteUrl(input.refreshUrl || '') || defaults.refreshUrl;
    const returnUrl = toAbsoluteUrl(input.returnUrl || '') || defaults.returnUrl;
    const account = await ensureConnectedAccount({
        store,
        stripe,
        country: input.country,
    });
    const link = await stripe.accountLinks.create({
        account: account.accountId,
        type: input.linkType,
        refresh_url: refreshUrl,
        return_url: returnUrl,
    });
    const status = await syncStripeConnectStatus({
        storeDocumentId: store.documentId,
        stripeTest: input.stripeTest,
    });
    return {
        ok: true,
        action: input.linkType === 'account_update'
            ? 'stripe.connect.review_link.create'
            : 'stripe.connect.onboarding_link.create',
        data: {
            account_id: account.accountId,
            created_account: account.created,
            link_type: input.linkType,
            url: link.url,
            expires_at: link.expires_at,
            refresh_url: refreshUrl,
            return_url: returnUrl,
            dashboard_url: defaults.dashboardUrl,
            status: status.data,
        },
        integrations: {
            required: INTEGRATION_REQUIREMENTS.stripeConnect,
        },
    };
}
async function createStripeConnectDashboardLink(input) {
    const store = await getStoreByDocumentId(input.storeDocumentId);
    if (!store) {
        return {
            ok: false,
            action: 'stripe.connect.dashboard_link.create',
            reason: 'Store not found',
            required: INTEGRATION_REQUIREMENTS.stripeConnect,
        };
    }
    if (!isNonEmptyString(store.stripe_customer_id)) {
        return {
            ok: false,
            action: 'stripe.connect.dashboard_link.create',
            reason: 'Store does not have a connected Stripe account yet',
            required: INTEGRATION_REQUIREMENTS.stripeConnect,
        };
    }
    const stripe = pickStripeClient(input.stripeTest);
    if (!stripe) {
        return {
            ok: false,
            action: 'stripe.connect.dashboard_link.create',
            reason: 'Stripe client is not configured',
            required: INTEGRATION_REQUIREMENTS.stripeConnect,
        };
    }
    const defaults = buildDefaultStripeUrls(store);
    const redirectUrl = toAbsoluteUrl(input.returnUrl || '') || defaults.dashboardUrl;
    try {
        const loginLink = await stripe.accounts.createLoginLink(store.stripe_customer_id);
        return {
            ok: true,
            action: 'stripe.connect.dashboard_link.create',
            data: {
                account_id: store.stripe_customer_id,
                url: loginLink.url,
                created: Date.now(),
                redirect_url: redirectUrl,
            },
            integrations: {
                required: INTEGRATION_REQUIREMENTS.stripeConnect,
            },
        };
    }
    catch (error) {
        return {
            ok: false,
            action: 'stripe.connect.dashboard_link.create',
            reason: error?.message || 'Failed to create Stripe dashboard login link',
            required: INTEGRATION_REQUIREMENTS.stripeConnect,
        };
    }
}
async function placeholderCreateStripeConnectOnboardingLink(input) {
    return createStripeConnectLink({
        ...input,
        linkType: 'account_onboarding',
    });
}
async function placeholderSyncSubscriber(input) {
    return {
        ok: false,
        action: 'sendgrid.subscriber.sync',
        status: 'placeholder',
        reason: 'Subscriber sync endpoint exists but third-party sync orchestration is deferred to phase 2 implementation.',
        required: INTEGRATION_REQUIREMENTS.sendgridMarketing,
        payload: input,
    };
}
async function placeholderSendNewsletter(input) {
    return {
        ok: false,
        action: 'sendgrid.newsletter.send',
        status: 'placeholder',
        reason: 'Newsletter send endpoint exists but third-party send execution is deferred to phase 2 implementation.',
        required: INTEGRATION_REQUIREMENTS.sendgridMarketing,
        payload: input,
    };
}
