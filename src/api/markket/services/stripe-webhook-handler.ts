/**
 * Stripe webhook event handling service
 *
 * Processes Stripe webhook events with clear separation of concerns
 * Makes webhook handler more testable and maintainable
 *
 * @module services/stripe-webhook-handler
 */

import { deferredFeeRetrieval } from './stripe-fees-retriever';
import { sendOrderNotification, notifyStoreOfPurchase } from './notification';
import { getStripeClient } from './stripe';

interface CheckoutSessionData {
  paymentIntent: string;
  paymentLinkId: string;
  shipping: any;
  buyerEmail: string;
  isTest: boolean;
  sessionId: string;
}

interface TranslatedExtensionEntry {
  key: string;
  config: Record<string, unknown>;
}

interface OrderData {
  documentId: string;
  Amount: number;
  STRIPE_PAYMENT_ID: string;
  extra: Record<string, any>;
}

function simplifyWidgetMedia(media: unknown): Array<Record<string, unknown>> {
  const list = Array.isArray(media) ? media : media ? [media] : [];
  return list
    .filter((m): m is Record<string, any> => Boolean(m && typeof m === 'object'))
    .map((m) => ({
      id: m.id ?? null,
      documentId: m.documentId ?? null,
      url: m.url ?? null,
      mime: m.mime ?? null,
      alternativeText: m.alternativeText ?? null,
      name: m.name ?? null,
    }));
}

/**
 * Collects and deduplicates translated widget extensions across all products
 * in an order's line items/details, preserving any existing `order.extensions`.
 */
async function buildOrderWidgetExtensions(
  strapi: any,
  orderDetails: Array<Record<string, any>>,
  existingExtensions: unknown = []
): Promise<TranslatedExtensionEntry[]> {
  const baseExtensions: TranslatedExtensionEntry[] = Array.isArray(existingExtensions)
    ? existingExtensions.map((ext: any) => ({
      key: ext.key,
      config: ext.config ?? {},
    }))
    : [];

  const seenProductKeys = new Set<string>();
  const widgetExtensions: TranslatedExtensionEntry[] = [];

  for (const item of orderDetails) {
    let productObj =
      item?.product && typeof item.product === 'object' ? item.product : null;

    const productIdOrDocId =
      productObj?.documentId ??
      productObj?.id ??
      (typeof item?.product === 'string' || typeof item?.product === 'number'
        ? item.product
        : typeof item?.price?.product === 'string' || typeof item?.price?.product === 'number'
          ? item.price.product
          : null);

    if (!productObj && productIdOrDocId !== null) {
      const matches = await strapi.documents('api::product.product').findMany({
        filters:
          typeof productIdOrDocId === 'string'
            ? { documentId: { $eq: productIdOrDocId } }
            : { id: { $eq: productIdOrDocId } },
        populate: {
          widgets: {
            populate: ['media'],
          },
        },
        limit: 1,
      });
      productObj = matches[0] ?? null;
    } else if (productObj && !Array.isArray(productObj.widgets) && productObj.documentId) {
      const fullProduct = await strapi.documents('api::product.product').findOne({
        documentId: productObj.documentId,
        populate: {
          widgets: {
            populate: ['media'],
          },
        },
      });
      if (fullProduct) {
        productObj = fullProduct;
      }
    }

    if (!productObj) continue;

    const dedupeKey = String(productObj.documentId ?? productObj.id ?? '');
    if (dedupeKey && seenProductKeys.has(dedupeKey)) continue;
    if (dedupeKey) seenProductKeys.add(dedupeKey);

    widgetExtensions.push(...translateProductWidgetsToExtensions(productObj));
  }

  // Merge without duplicating identical `key` entries
  const mergedByKey = new Map<string, TranslatedExtensionEntry>();
  for (const entry of baseExtensions) {
    if (entry?.key) mergedByKey.set(entry.key, entry);
  }
  for (const entry of widgetExtensions) {
    if (entry?.key) mergedByKey.set(entry.key, entry);
  }

  return Array.from(mergedByKey.values());
}

/**
 * Translates active widgets from a product into `common.extensions_config` entries
 * (`{ key, config }`) for `order.extensions`.
 */
function translateProductWidgetsToExtensions(
  product: Record<string, any> | null | undefined
): TranslatedExtensionEntry[] {
  if (!product || typeof product !== 'object') {
    return [];
  }

  const widgets = Array.isArray(product.widgets) ? product.widgets : [];
  const productRef = product.documentId ?? product.id ?? 'unknown';

  return widgets
    .filter((w: Record<string, any>) => w && w.is_active !== false)
    .map((w: Record<string, any>, idx: number) => {
      const slug = typeof w.slug === 'string' && w.slug.trim() ? w.slug.trim() : `widget_${idx}`;
      return {
        key: `widget:${productRef}:${slug}`,
        config: {
          source: 'product.widget',
          widgetId: w.id ?? null,
          widgetDocumentId: w.documentId ?? null,
          productId: product.id ?? null,
          productDocumentId: product.documentId ?? null,
          slug,
          slot: w.slot ?? null,
          is_active: w.is_active ?? true,
          items: w.items ?? null,
          meta: w.meta ?? {},
          media: simplifyWidgetMedia(w.media),
        },
      };
    });
}

/**
 * Attempt to retrieve actual Stripe fees
 *
 * @async
 * @private
 * @param {CheckoutSessionData} session - Session data
 * @returns {Promise<Record<string, any> | null>} Fee object or null
 */
async function retrieveActualFees(session: CheckoutSessionData): Promise<Record<string, any> | null> {
  if (!session.paymentIntent) {
    return null;
  }

  try {
    const stripe = getStripeClient(session.isTest);
    if (!stripe) return null;

    const balanceTxns = await stripe.balanceTransactions.list({
      source: session.paymentIntent,
      limit: 1,
    });

    if (balanceTxns.data && balanceTxns.data.length > 0) {
      const txn = balanceTxns.data[0];
      return {
        fees_cents: txn.fee,
        fees_usd: (txn.fee / 100).toFixed(2),
        net_cents: txn.net,
        net_usd: (txn.net / 100).toFixed(2),
      };
    }
  } catch (error) {
    console.error('[WEBHOOK_HANDLER] Fee retrieval failed:', error?.message);
  }

  return null;
}

/**
 * Build order from Stripe session data
 *
 * @private
 * @param {any} session - Stripe session object
 * @param {CheckoutSessionData} sessionData - Processed session data
 * @param {Record<string, any>} actualStripeFees - Actual fees or null
 * @returns {Object} Order data ready for creation
 */
function buildOrderData(
  session: any,
  sessionData: CheckoutSessionData,
  actualStripeFees: Record<string, any> | null,
  status: string,
): any {
  return {
    data: {
      stripe_payment_id: session.id,
      amount: session.amount_total ? session.amount_total / 100 : 0,
      currency: session.currency?.toUpperCase() || 'USD',
      order_status: status || 'paid',
      store: session.metadata?.store_id || null,
      shipping_ddress: {
        name: sessionData.shipping?.name || session.customer_details?.name,
        email: sessionData.buyerEmail,
        street: sessionData.shipping?.address?.line1 || sessionData.shipping?.line1,
        street_2: sessionData.shipping?.address?.line2 || sessionData.shipping?.line2,
        city: sessionData.shipping?.address?.city || sessionData.shipping?.city,
        state: sessionData.shipping?.address?.state || sessionData.shipping?.state,
        zipcode: sessionData.shipping?.address?.postal_code || sessionData.shipping?.postal_code,
        country: sessionData.shipping?.address?.country || sessionData.shipping?.country,
      },
      payment_attempts: [{
        timestampt: new Date(),
        buyer_email: sessionData.buyerEmail,
        payment_attempt_status: 'Succeeded',
        reason: '',
        session_id: session.id,
        amount: session.amount_total ? session.amount_total / 100 : 0,
        currency: session.currency?.toUpperCase() || 'USD'
      }],
      details: session.line_items?.data?.map((item: any) => ({
        price: (item.amount_total || 0) / 100,
        product: item.price?.product || null,
        quantity: item.quantity || 1,
        name: item.description || item.price?.product?.name || '',
        metadata: item.price?.metadata || {}
      })) || [],
      extra: {
        stripe_session_id: session.id,
        stripe_payment_link: sessionData.paymentLinkId,
        stripe_payment_intent: sessionData.paymentIntent,
        stripe_customer: session.customer,
        stripe_customer_details: session.customer_details,
        stripe_payment_status: session.payment_status,
        stripe_mode: session.mode,
        created_from: 'webhook_fallback',
        created_at: new Date().toISOString(),
        is_test: session.id.startsWith('cs_test_'),
        session_metadata: session.metadata || {},
        stripe_actual_fees: actualStripeFees,
      }
    }
  };
}

/**
 * Handle Stripe checkout.session.completed webhook
 *
 * Main entry point for processing completed checkout sessions
 *
 * @async
 * @param {any} session - Stripe session from event
 * @param {boolean} isTest - Whether this is a test mode session
 * @returns {Promise<OrderData>} Updated order data
 */
export async function handleCheckoutSessionCompleted(
  session: any,
  isTest: boolean
): Promise<OrderData> {
  const sessionData: CheckoutSessionData = {
    paymentIntent: session.payment_intent,
    paymentLinkId: session.payment_link,
    shipping: session.shipping_details || session.customer_details || session?.shipping,
    buyerEmail: session.customer_details?.email,
    isTest,
    sessionId: session.id,
  };

  // Attempt immediate fee retrieval
  const actualStripeFees = await retrieveActualFees(sessionData);

  // Find existing order by payment link
  let order = sessionData.paymentLinkId ? await strapi.db.query('api::order.order').findOne({
    where: { stripe_payment_id: sessionData.paymentLinkId },
    populate: ['store.users', 'store.settings', 'shipping_address', 'buyer', 'details', 'payment_attempts']
  }) : null;

  if (!order) {
    console.log('[stripe-webhook-handler]:creating:order');
    const orderData = buildOrderData(session, sessionData, actualStripeFees, 'paid');
    order = await strapi.service('api::order.order').create(orderData);
  } else {
    console.log('[stripe-webhook-handler]:updating:order');

    const prevAttempts = Array.isArray(order.payment_attempts) ? order.payment_attempts : [];
    const newAttempt = {
      timestampt: new Date(),
      buyer_email: sessionData.buyerEmail,
      payment_attempt_status: 'Succeeded',
      reason: '',
      session_id: session.id,
    };

    console.log(`updating:order:${order.documentId}`);

    try {
      const orderDetailsForWidgets = Array.isArray(order.details) && order.details.length > 0
        ? order.details
        : (session.line_items?.data ?? []);

      const extensions = await buildOrderWidgetExtensions(
        strapi,
        orderDetailsForWidgets,
        order.extensions
      );

      order = await strapi.service('api::order.order').update(order.documentId, {
        populate: ['shipping_address', 'store', 'details', 'extensions'],
        extensions,
        data: {
          order_status: 'paid',
          payment_attempts: [...prevAttempts, newAttempt],
          shipping_address: {
            name: sessionData.shipping?.name || session.customer_details?.name || order?.shipping_address?.name,
            email: sessionData.buyerEmail || order?.shipping_address?.email,
            street: sessionData.shipping?.address?.line1 || sessionData.shipping?.line1,
            street_2: sessionData.shipping?.address?.line2 || sessionData.shipping?.line2,
            city: sessionData.shipping?.address?.city || sessionData.shipping?.city,
            state: sessionData.shipping?.address?.state || sessionData.shipping?.state,
            zipcode: sessionData.shipping?.address?.postal_code || sessionData.shipping?.postal_code,
            country: sessionData.shipping?.address?.country || sessionData.shipping?.country,
          },
          extra: {
            ...(order.extra as Record<string, any>),
            stripe_session_id: session.id,
            stripe_payment_intent: sessionData.paymentIntent,
            stripe_actual_fees: actualStripeFees,
          },
        }
      });
      console.log(`updated:order:${order.documentId}:status:${order?.order_status}`);
    } catch (e) {
      console.error(`error:update:order${e}`);
    }
  }

  // Schedule deferred fee retrieval if needed
  if (sessionData.paymentIntent && !actualStripeFees) {
    deferredFeeRetrieval(
      order.documentId,
      sessionData.paymentIntent,
      isTest,
      2000
    );
  }

  // Notify store of purchase
  if (order?.store?.documentId) {
    const storeUsers = order?.store?.users || [];
    const emails = new Set(storeUsers.filter((user: any) => user.confirmed).map((user: any) => user.email));
    const storeSettingsEmail = order.store?.settings?.support_email || order.store?.settings?.reply_to_email;

    if (storeSettingsEmail) {
      emails.add(storeSettingsEmail);
    }

    if (emails.size > 0) {
      await notifyStoreOfPurchase({
        strapi,
        order,
        emails: Array.from(emails) as string[],
        store: order.store as any
      });
    }
  }

  await sendOrderNotification({ strapi, order, store: order.store });

  return order;
}
