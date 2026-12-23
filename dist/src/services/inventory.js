"use strict";
/**
 * Order availability rules.
 *
 * Stock model — three fields, three jobs:
 * - `prices[].inventory`  authoritative per-variant stock. `null` = untracked.
 * - `product.quantity`    derived rollup of tracked price inventories. `null` = nothing tracked.
 * - `product.is_sold_out` manual display override. Never computed.
 *
 * A number means "track it", `null` means "ignore it", and `is_sold_out` always wins.
 *
 * Everything here is pure: no Strapi, no I/O, no mutation. Callers pass populated
 * products in and get typed issues back, so the same rules serve the checkout
 * guard and any future pre-flight UI check.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeQuantity = normalizeQuantity;
exports.matchPrice = matchPrice;
exports.rollupQuantity = rollupQuantity;
exports.normalizeShipsTo = normalizeShipsTo;
exports.checkAvailability = checkAvailability;
function normalizeQuantity(value) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 1) {
        return 1;
    }
    return Math.floor(parsed);
}
/**
 * Resolve the price component a line item refers to.
 * Components carry no `documentId`, so matching is by `stripe_id` or component `id`.
 */
function matchPrice(product, item) {
    const prices = Array.isArray(product?.prices) ? product.prices : [];
    if (prices.length === 0) {
        return null;
    }
    const stripePriceId = typeof item?.stripe_price_id === 'string' ? item.stripe_price_id.trim() : '';
    const priceId = typeof item?.price_id === 'string' ? item.price_id.trim() : '';
    const lookup = [stripePriceId, priceId].filter(Boolean);
    if (lookup.length === 0) {
        return null;
    }
    for (const needle of lookup) {
        const index = prices.findIndex((price) => price?.stripe_id === needle ||
            price?.stripe_price_id === needle ||
            String(price?.id) === needle);
        if (index !== -1) {
            return { price: prices[index], index };
        }
    }
    return null;
}
/**
 * Sum of tracked price inventories, or `null` when no price tracks stock.
 */
function rollupQuantity(prices) {
    if (!Array.isArray(prices)) {
        return null;
    }
    const tracked = prices
        .map((price) => (typeof price?.inventory === 'number' ? price.inventory : null))
        .filter((value) => value !== null);
    if (tracked.length === 0) {
        return null;
    }
    return tracked.reduce((total, value) => total + Math.max(0, value), 0);
}
/**
 * `ships_to` is a JSON field with no fixed shape yet, so accept the plausible
 * spellings: `["US"]`, `[{ country: "US" }]`, `[{ code: "US" }]`.
 * An empty or missing list means "ships anywhere".
 */
function normalizeShipsTo(value) {
    if (!Array.isArray(value) || value.length === 0) {
        return null;
    }
    const codes = value
        .map((entry) => {
        if (typeof entry === 'string') {
            return entry;
        }
        if (entry && typeof entry === 'object') {
            const record = entry;
            return record.country ?? record.code ?? record.iso ?? record.name;
        }
        return null;
    })
        .filter((entry) => typeof entry === 'string' && entry.trim() !== '')
        .map((entry) => entry.trim().toUpperCase());
    return codes.length > 0 ? codes : null;
}
function stockMessage(productName, available) {
    return available <= 0
        ? `${productName} is sold out.`
        : `Only ${available} of ${productName} left.`;
}
function checkAvailability({ items, shippingCountry, }) {
    const issues = [];
    const country = typeof shippingCountry === 'string' ? shippingCountry.trim().toUpperCase() : '';
    const byProduct = new Map();
    for (const item of items) {
        const product = item?.product && typeof item.product === 'object' ? item.product : null;
        if (!product) {
            issues.push({
                code: 'PRODUCT_MISSING',
                productDocumentId: null,
                productName: String(item?.name || 'Unknown item'),
                requested: normalizeQuantity(item?.quantity),
                available: null,
                ui_message: 'One of the items in this order is no longer available.',
            });
            continue;
        }
        const key = String(product.documentId ?? product.id ?? product.name ?? '');
        const group = byProduct.get(key) ?? { product, lines: [] };
        group.lines.push(item);
        byProduct.set(key, group);
    }
    for (const { product, lines } of byProduct.values()) {
        const productName = String(product.name || product.title || 'This item');
        const productDocumentId = product.documentId ?? null;
        const requestedTotal = lines.reduce((total, line) => total + normalizeQuantity(line.quantity), 0);
        if (product.is_active === false) {
            issues.push({
                code: 'PRODUCT_INACTIVE',
                productDocumentId,
                productName,
                requested: requestedTotal,
                available: null,
                ui_message: `${productName} is not currently for sale.`,
            });
            continue;
        }
        if (product.is_sold_out === true) {
            issues.push({
                code: 'PRODUCT_SOLD_OUT',
                productDocumentId,
                productName,
                requested: requestedTotal,
                available: 0,
                ui_message: `${productName} is sold out.`,
            });
            continue;
        }
        // Same variant ordered on several lines must be counted together.
        const byPrice = new Map();
        let untrackedRequested = 0;
        for (const line of lines) {
            const requested = normalizeQuantity(line.quantity);
            const matched = matchPrice(product, line);
            if (!matched) {
                untrackedRequested += requested;
                continue;
            }
            if (matched.price.hidden === true) {
                issues.push({
                    code: 'PRICE_HIDDEN',
                    productDocumentId,
                    productName,
                    requested,
                    available: null,
                    ui_message: `${productName} is not available in the selected option.`,
                });
                continue;
            }
            const shipsTo = normalizeShipsTo(matched.price.ships_to);
            if (country && shipsTo && !shipsTo.includes(country)) {
                issues.push({
                    code: 'DOES_NOT_SHIP_TO_COUNTRY',
                    productDocumentId,
                    productName,
                    requested,
                    available: null,
                    ui_message: `${productName} does not ship to the selected country.`,
                });
                continue;
            }
            const bucketKey = String(matched.price.stripe_id ?? matched.index);
            const bucket = byPrice.get(bucketKey) ?? {
                price: matched.price,
                requested: 0,
                index: matched.index,
            };
            bucket.requested += requested;
            byPrice.set(bucketKey, bucket);
        }
        for (const { price, requested } of byPrice.values()) {
            if (typeof price.inventory === 'number' && price.inventory < requested) {
                issues.push({
                    code: 'INSUFFICIENT_STOCK',
                    productDocumentId,
                    productName,
                    requested,
                    available: price.inventory,
                    ui_message: stockMessage(productName, price.inventory),
                });
            }
        }
        // Lines with no variant fall back to the product-level rollup.
        if (untrackedRequested > 0 &&
            typeof product.quantity === 'number' &&
            product.quantity < untrackedRequested) {
            issues.push({
                code: 'INSUFFICIENT_STOCK',
                productDocumentId,
                productName,
                requested: untrackedRequested,
                available: product.quantity,
                ui_message: stockMessage(productName, product.quantity),
            });
        }
    }
    return { ok: issues.length === 0, issues };
}
