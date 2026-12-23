"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildReceiptUrl = buildReceiptUrl;
/**
 * Client-facing receipt URLs.
 *
 * Default storefront receipt route is the store subdomain:
 * `https://{storeSlug}.markket.place/receipt?order_id={order.uuid}&session_id={sessionId}`
 * (or `/{storeSlug}/receipt` when MARKKET_CLIENT_URL points to localhost).
 * Stores with `settings.domain` keep their custom domain.
 */
function normalizeBase(value) {
    return value.trim().replace(/\/+$/, '');
}
function isLocalBase(value) {
    try {
        const url = new URL(value);
        return ['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(url.hostname);
    }
    catch {
        return /localhost|127\.0\.0\.1/i.test(value);
    }
}
function buildReceiptUrl(params) {
    const slug = String(params.storeSlug || '').trim();
    const customDomain = params.storeDomain && String(params.storeDomain).trim();
    const fallback = normalizeBase(String(params.fallbackBase || process.env.MARKKET_CLIENT_URL || 'https://markket.place'));
    const query = new URLSearchParams();
    if (params.orderUuid)
        query.set('order_id', String(params.orderUuid));
    if (params.sessionId)
        query.set('session_id', String(params.sessionId));
    const qs = query.toString();
    const suffix = qs ? `?${qs}` : '';
    if (customDomain) {
        const base = normalizeBase(customDomain);
        const path = slug ? `/${encodeURIComponent(slug)}/receipt` : '/receipt';
        return `${base}${path}${suffix}`;
    }
    if (slug && !isLocalBase(fallback)) {
        try {
            const url = new URL(fallback);
            const host = `${slug}.${url.hostname}`.toLowerCase();
            return `${url.protocol}//${host}/receipt${suffix}`;
        }
        catch {
            // Fall through to path-based URL when fallbackBase is not a URL.
        }
    }
    const path = slug ? `/${encodeURIComponent(slug)}/receipt` : '/receipt';
    return `${fallback}${path}${suffix}`;
}
