/**
 * order stripe controller
 */
import Stripe from 'stripe';

const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2025-02-24.acacia' as Stripe.LatestApiVersion,
});

const SHIPPING_EXTENSION_KEY = 'markket:api:basic-shipping-each';

type ShippingRegionMap = Record<string, number | undefined>;

function extractUsShippingPerUnit(
  shippingConfig: unknown,
  stateCode?: string
): number {
  if (!shippingConfig || typeof shippingConfig !== 'object') {
    return 0;
  }

  const usRules = (shippingConfig as Record<string, unknown>).US as
    | ShippingRegionMap
    | number
    | undefined;

  if (typeof usRules === 'number') {
    return Number.isFinite(usRules) ? usRules : 0;
  }

  if (!usRules || typeof usRules !== 'object') {
    return 0;
  }

  const normalizedState =
    typeof stateCode === 'string' ? stateCode.trim().toUpperCase() : '';

  if (normalizedState) {
    for (const [regionKey, rateValue] of Object.entries(usRules)) {
      if (regionKey === 'default' || typeof rateValue !== 'number') continue;
      const stateList = regionKey
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      if (stateList.includes(normalizedState)) {
        return Number.isFinite(rateValue) ? rateValue : 0;
      }
    }
  }

  const fallback = usRules.default;
  return typeof fallback === 'number' && Number.isFinite(fallback) ? fallback : 0;
}

function getExtensionConfig(extensions: unknown): unknown {
  if (!Array.isArray(extensions)) {
    return null;
  }

  const match = extensions.find(
    (ext: Record<string, any>) => ext?.key === SHIPPING_EXTENSION_KEY
  );

  return match?.config ?? null;
}

/**
 * Precedence:
 * 1. matchedPrice.extensions (where key === 'markket:api:basic-shipping-each')
 * 2. product.extensions
 * 3. store.extensions
 */
function resolveItemShippingConfig(
  item: Record<string, any>,
  store: Record<string, any> | null | undefined
) {
  const product =
    item?.product && typeof item.product === 'object' ? item.product : null;
  const priceList = Array.isArray(product?.prices)
    ? product.prices
    : Array.isArray(product?.price)
      ? product.price
      : [];

  const matchedPrice =
    priceList.find(
      (p: Record<string, any>) =>
        (item?.stripe_price_id &&
          (p?.stripe_price_id === item.stripe_price_id ||
            p?.stripe_id === item.stripe_price_id)) ||
        (item?.price_id &&
          (String(p?.id) === String(item.price_id) ||
            p?.price_id === item.price_id ||
            p?.stripe_price_id === item.price_id ||
            p?.stripe_id === item.price_id)) ||
        (item?.price_key && p?.key === item.price_key)
    ) ?? priceList[0];

  return (
    getExtensionConfig(matchedPrice?.extensions) ??
    getExtensionConfig(product?.extensions) ??
    getExtensionConfig(store?.extensions) ??
    null
  );
}

export default ({ strapi }: { strapi: any }) => ({
  /**
   * POST /api/orders/:uuid/stripe-link
   * Loads order by uuid, calculates items + US shipping
   * (price.extensions > product.extensions > store.extensions), saves the new
   * session_id onto the order, and returns { url, sessionId, orderUuid, documentId }.
   */
  async createLink(ctx: any) {
    try {
      const orderId = ctx.params?.uuid?.toString().trim();

      if (!orderId) {
        return ctx.badRequest('Missing order_id');
      }

      if (!process.env.STRIPE_SECRET_KEY) {
        return ctx.internalServerError('STRIPE_SECRET_KEY is not configured');
      }

      const populateConfig = {
        store: {
          populate: ['settings', 'extensions'],
        },
        shipping_address: true,
        details: {
          populate: {
            product: {
              populate: ['prices', 'prices.extensions', 'price', 'price.extensions', 'extensions'],
            },
          },
        },
        payment_attempts: true,
      };

      const byUuid = await strapi.documents('api::order.order').findMany({
        filters: { uuid: { $eq: orderId } },
        populate: populateConfig,
        limit: 1,
      });
      const order = byUuid[0] ?? null;

      if (!order) {
        return ctx.notFound('Order not found');
      }

      const details = Array.isArray(order.details) ? order.details : [];
      if (details.length === 0) {
        return ctx.badRequest('Order has no items in details');
      }

      const currency = (order.currency || 'usd').toLowerCase();
      const stateCode =
        (order.shipping_address as Record<string, any> | null)?.state ||
        (order.shipping_address as Record<string, any> | null)?.province;

      let shippingDollars = 0;
      const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];

      for (const rawItem of details) {
        const item = rawItem as Record<string, any>;
        const quantity = Math.max(1, Number(item.quantity ?? 1) || 1);

        const shippingConfig = resolveItemShippingConfig(
          item,
          order.store as Record<string, any>
        );
        shippingDollars +=
          extractUsShippingPerUnit(shippingConfig, stateCode) * quantity;

        const customAmount =
          item.custom_amount !== undefined && item.custom_amount !== null
            ? Number(item.custom_amount)
            : item.customAmount !== undefined && item.customAmount !== null
              ? Number(item.customAmount)
              : undefined;

        const stripePriceId = item.stripe_price_id || item.price_id;

        if (
          typeof customAmount === 'number' &&
          Number.isFinite(customAmount) &&
          customAmount > 0
        ) {
          lineItems.push({
            quantity,
            price_data: {
              currency,
              unit_amount: Math.round(customAmount * 100),
              product_data: {
                name:
                  item.name ||
                  (item.product as Record<string, any> | null)?.title ||
                  (item.product as Record<string, any> | null)?.name ||
                  'Order Item',
              },
            },
          });
        } else if (typeof stripePriceId === 'string' && stripePriceId.trim().startsWith('price_')) {
          lineItems.push({
            price: stripePriceId.trim(),
            quantity,
          });
        } else if (
          item.unit_price !== undefined &&
          item.unit_price !== null &&
          Number(item.unit_price) > 0
        ) {
          lineItems.push({
            quantity,
            price_data: {
              currency,
              unit_amount: Math.round(Number(item.unit_price) * 100),
              product_data: {
                name:
                  item.name ||
                  (item.product as Record<string, any> | null)?.title ||
                  (item.product as Record<string, any> | null)?.name ||
                  'Order Item',
              },
            },
          });
        } else {
          return ctx.badRequest(
            'Each item in details must have a valid stripe_price_id, unit_price, or custom_amount'
          );
        }
      }

      if (shippingDollars > 0) {
        lineItems.push({
          quantity: 1,
          price_data: {
            currency,
            unit_amount: Math.round(shippingDollars * 100),
            product_data: {
              name: stateCode
                ? `US Shipping (${String(stateCode).toUpperCase()})`
                : 'US Shipping',
            },
          },
        });
      }

      const store = order.store as Record<string, any> | null;
      const baseUrl =
        (ctx.request?.body?.redirect_to_url as string | undefined) ||
        (store?.slug
          ? `https://markket.place/store/${store.slug}/receipt`
          : 'https://markket.place/receipt');

      const separator = baseUrl.includes('?') ? '&' : '?';
      const successUrl = `${baseUrl}${separator}order=${encodeURIComponent(order.uuid)}&session_id={CHECKOUT_SESSION_ID}`;
      const cancelUrl = `${baseUrl}${separator}order=${encodeURIComponent(order.uuid)}&canceled=1`;

      const session = await stripeClient.checkout.sessions.create({
        mode: order.billing_type === 'recurring' ? 'subscription' : 'payment',
        line_items: lineItems,
        success_url: successUrl,
        cancel_url: cancelUrl,
        metadata: {
          orderDocumentId: order.documentId,
          orderUuid: order.uuid,
          storeId: store?.documentId || '',
        },
      });

      const existingAttempts = Array.isArray(order.payment_attempts)
        ? order.payment_attempts
        : [];

      await strapi.documents('api::order.order').update({
        documentId: order.documentId,
        data: {
          stripe_payment_id: session.id,
          order_status: order.order_status === 'open' ? 'pending' : order.order_status,
          payment_attempts: [
            ...existingAttempts,
            {
              session_id: session.id,
              status: 'created',
              amount: Number(order.amount ?? 0),
              currency: order.currency || 'USD',
            },
          ],
        },
      });

      ctx.status = 200;
      return {
        url: session.url,
        sessionId: session.id,
        orderUuid: order.uuid,
        documentId: order.documentId,
      };
    } catch (error: any) {
      strapi.log.error('[order.stripe.createLink] failed:', error);
      return ctx.badRequest(error?.message || 'Failed to create Stripe checkout link');
    }
  },
});
