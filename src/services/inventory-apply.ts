/**
 * Applies an order's inventory effects exactly once.
 *
 * Two callers funnel here so the rules live in one place:
 * - the order document middleware, which catches admin edits (no webhook fires)
 * - the Stripe checkout webhook, which catches customer purchases
 *
 * Guarantees:
 * - Idempotent. The order's `extra.inventory_decremented` flag is claimed
 *   before any product is touched and released again if the work throws, so a
 *   failed attempt retries instead of double-decrementing. A hard process crash
 *   after the claim leaves the flag set and skips the decrement (fail-safe).
 * - Fail-safe. Never throws. A missed decrement is a refund; a blocked sale is
 *   lost revenue, so callers are never interrupted.
 * - Only tracked stock moves. A price with `inventory: null` is untracked and
 *   is skipped entirely, including `amount_sold`.
 * - `is_sold_out` is never written. It is a manual display override.
 */

import { matchPrice, normalizeQuantity, rollupQuantity } from './inventory';

const ORDER_UID = 'api::order.order';
const PRODUCT_UID = 'api::product.product';

export interface AppliedProduct {
  documentId: string;
  sold: number;
  quantity: number | null;
}

export interface ApplyInventoryResult {
  applied: boolean;
  skipped: boolean;
  reason?: string;
  products: AppliedProduct[];
}

const SKIPPED: ApplyInventoryResult = { applied: false, skipped: true, products: [] };

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Decrement tracked stock and increment `amount_sold` for a paid order.
 * Safe to call repeatedly and from any code path.
 */
export async function applyOrderInventory(
  strapi: any,
  orderDocumentId: string
): Promise<ApplyInventoryResult> {
  if (!orderDocumentId) {
    return { ...SKIPPED, reason: 'missing_order_id' };
  }

  try {
    const order = await strapi.documents(ORDER_UID).findOne({
      documentId: orderDocumentId,
      populate: ['details', 'details.product', 'details.product.prices'],
    });

    if (!order) {
      return { ...SKIPPED, reason: 'order_not_found' };
    }

    if (order.order_status !== 'paid') {
      return { ...SKIPPED, reason: 'not_paid' };
    }

    const extra = order.extra && typeof order.extra === 'object' ? order.extra : {};

    if (extra.inventory_decremented) {
      return { ...SKIPPED, reason: 'already_applied' };
    }

    if (!(await claimOrder(strapi, orderDocumentId, extra))) {
      return { ...SKIPPED, reason: 'claim_failed' };
    }

    try {
      const products = await strapi.db.transaction(() =>
        applyLines(strapi, order.details)
      );

      return { applied: true, skipped: false, products };
    } catch (error) {
      await releaseOrder(strapi, orderDocumentId, extra);
      throw error;
    }
  } catch (error) {
    strapi.log.error('[inventory] apply failed', {
      orderDocumentId,
      error: describe(error),
    });

    return { ...SKIPPED, reason: 'error' };
  }
}

/**
 * Claim the idempotency flag before touching products.
 * `db.query` bypasses document middleware, so this cannot re-enter the order
 * middleware that called us.
 */
async function claimOrder(
  strapi: any,
  documentId: string,
  extra: Record<string, unknown>
): Promise<boolean> {
  try {
    await strapi.db.query(ORDER_UID).update({
      where: { documentId },
      data: {
        extra: {
          ...extra,
          inventory_decremented: true,
          inventory_decremented_at: new Date().toISOString(),
        },
      },
    });

    return true;
  } catch (error) {
    strapi.log.error('[inventory] claim failed', { documentId, error: describe(error) });
    return false;
  }
}

/** Hand the claim back so a later attempt can retry. */
async function releaseOrder(
  strapi: any,
  documentId: string,
  extra: Record<string, unknown>
): Promise<void> {
  try {
    const { inventory_decremented_at: _at, ...rest } = extra as Record<string, unknown>;

    await strapi.db.query(ORDER_UID).update({
      where: { documentId },
      data: { extra: { ...rest, inventory_decremented: false } },
    });
  } catch (error) {
    strapi.log.error('[inventory] release failed', { documentId, error: describe(error) });
  }
}

/** Resolve a product documentId from a Stripe price id when the line has no product relation. */
async function resolveProductByPriceId(
  strapi: any,
  stripePriceId: unknown
): Promise<string | null> {
  if (typeof stripePriceId !== 'string' || !stripePriceId.trim()) {
    return null;
  }

  try {
    const matches = await strapi.documents(PRODUCT_UID).findMany({
      filters: { prices: { stripe_id: { $eq: stripePriceId.trim() } } },
      fields: ['documentId'],
      limit: 1,
    });
    return matches?.[0]?.documentId ? String(matches[0].documentId) : null;
  } catch (error) {
    strapi.log.warn('[inventory] product lookup by price failed', {
      stripePriceId,
      error: describe(error),
    });
    return null;
  }
}

/** Group line items by product so the same variant ordered twice counts once. */
async function applyLines(strapi: any, details: unknown): Promise<AppliedProduct[]> {
  const byProduct = new Map<string, any[]>();

  for (const item of Array.isArray(details) ? details : []) {
    const product = item?.product;
    let documentId =
      product && typeof product === 'object' ? String(product.documentId || '') : '';

    if (!documentId) {
      documentId =
        (await resolveProductByPriceId(strapi, item?.stripe_price_id)) ||
        (await resolveProductByPriceId(strapi, item?.price_id)) ||
        '';
    }

    if (!documentId) {
      continue;
    }

    const lines = byProduct.get(documentId) ?? [];
    lines.push(item);
    byProduct.set(documentId, lines);
  }

  const applied: AppliedProduct[] = [];

  for (const [documentId, lines] of byProduct) {
    const result = await applyProduct(strapi, documentId, lines);
    if (result) {
      applied.push(result);
    }
  }

  return applied;
}

async function applyProduct(
  strapi: any,
  documentId: string,
  lines: any[]
): Promise<AppliedProduct | null> {
  const product = await strapi.documents(PRODUCT_UID).findOne({
    documentId,
    populate: ['prices'],
  });

  if (!product || !Array.isArray(product.prices)) {
    return null;
  }

  const prices = product.prices.map((price: any) => ({ ...price }));
  let sold = 0;

  for (const line of lines) {
    const matched = matchPrice({ prices }, line);

    if (!matched) {
      continue;
    }

    const price = prices[matched.index];

    // Untracked stock: nothing to decrement, nothing to count as sold.
    if (typeof price.inventory !== 'number') {
      continue;
    }

    const quantity = normalizeQuantity(line.quantity);
    price.inventory = Math.max(0, price.inventory - quantity);
    sold += quantity;
  }

  if (sold === 0) {
    return null;
  }

  const quantity = rollupQuantity(prices);
  const amountSold =
    (typeof product.amount_sold === 'number' ? product.amount_sold : 0) + sold;

  await strapi.documents(PRODUCT_UID).update({
    documentId,
    data: { prices, quantity, amount_sold: amountSold },
  });

  // Only republish products that were already live; a sale must not publish drafts.
  if (product.publishedAt) {
    await strapi.documents(PRODUCT_UID).publish({ documentId });
  }

  return { documentId, sold, quantity };
}
