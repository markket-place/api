"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildReceiptUrl = buildReceiptUrl;
/**
 * Client-facing receipt URLs.
 *
 * The storefront receipt route is `/{storeSlug}/receipt?order_id={order.uuid}&session_id={sessionId}`.
 */
function buildReceiptUrl(params) {
    const base = (params.storeDomain
        || params.fallbackBase
        || process.env.MARKKET_CLIENT_URL
        || 'https://markket.place').replace(/\/$/, '');
    const slug = String(params.storeSlug || '').trim();
    const path = slug ? `/${encodeURIComponent(slug)}/receipt` : '/receipt';
    const query = new URLSearchParams();
    if (params.orderUuid)
        query.set('order_id', String(params.orderUuid));
    if (params.sessionId)
        query.set('session_id', String(params.sessionId));
    const qs = query.toString();
    return `${base}${path}${qs ? `?${qs}` : ''}`;
}
