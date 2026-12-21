/**
 * Stripe webhook event handling service
 *
 * Processes Stripe webhook events with clear separation of concerns
 * Makes webhook handler more testable and maintainable
 *
 * @module api/markket/services/stripe-webhook-handler
 */

import { deferredFeeRetrieval } from './stripe-fees-retriever';
import { sendOrderNotification, notifyStoreOfPurchase } from './notification';
import { getStripeClient } from './stripe';
import { applyOrderInventory } from '../../../services/inventory-apply';
import { resolveDetailsProductRelations, buildOrderWidgetExtensions } from '../../order/services/order';

interface CheckoutSessionData {
  paymentIntent: string;
  paymentLinkId: string;
  shipping: any;
  buyerEmail: string;
  isTest: boolean;
  sessionId: string;
}

interface OrderData {
  documentId: string;
  amount?: number;
  Amount?: number;
  stripe_payment_id?: string;
  STRIPE_PAYMENT_ID?: string;
  extra: Record<string, any>;
}

function getStrapiInstance(providedStrapi?: any): any {
  return providedStrapi || (globalThis as any).strapi;
}

/**
 * Attempt to retrieve actual Stripe fees
 *
 * @async
 * @private
 * @param {CheckoutSessionData} session - Session data
 * @returns {Promise<Record<string, any> | null>} Fee object or null
 */
async function retrieveActualFees(
  session: CheckoutSessionData
): Promise<Record<string, any> | null> {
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
  } catch (error: any) {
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
  status: string
): any {
  const shippingSrc =
    sessionData.shipping?.address ||
    sessionData.shipping ||
    session.customer_details?.address;

  const currencyUpper = session.currency?.toUpperCase() || 'USD';
  const totalAmount = session.amount_total ? session.amount_total / 100 : 0;

  return {
    data: {
      uuid: session.metadata?.orderUuid || undefined,
      stripe_payment_id: session.id,
      amount: totalAmount,
      currency: currencyUpper,
      order_status: status || 'paid',
      store: session.metadata?.storeId || session.metadata?.store_id || null,
      shipping_address: {
        name: sessionData.shipping?.name || session.customer_details?.name,
        email: sessionData.buyerEmail,
        street: shippingSrc?.line1,
        street_2: shippingSrc?.line2,
        city: shippingSrc?.city,
        state: shippingSrc?.state,
        zipcode: shippingSrc?.postal_code,
        country: shippingSrc?.country,
      },
      payment_attempts: [
        {
          timestamp: new Date(),
          buyer_email: sessionData.buyerEmail,
          payment_attempt_status: 'Succeeded',
          reason: '',
          session_id: session.id,
          amount: totalAmount,
          currency: currencyUpper,
        },
      ],
      details:
        session.line_items?.data?.map((item: any) => {
          const quantity = item.quantity || 1;
          const lineTotal = (item.amount_total || 0) / 100;
          const unitPrice = quantity > 0 ? lineTotal / quantity : lineTotal;
          const stripePriceId =
            typeof item.price?.id === 'string' ? item.price.id : undefined;
          const stripeProductId =
            typeof item.price?.product === 'string'
              ? item.price.product
              : item.price?.product?.id;

          return {
            name: item.description || item.price?.product?.name || 'Order Item',
            quantity,
            unit_price: unitPrice,
            total_price: lineTotal,
            stripe_price_id: stripePriceId,
            stripe_product_id: stripeProductId,
            currency: currencyUpper,
          };
        }) || [],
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
        is_test: session.id?.startsWith('cs_test_'),
        session_metadata: session.metadata || {},
        stripe_actual_fees: actualStripeFees,
      },
    },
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
 * @param {any} [providedStrapi] - Optional Strapi instance
 * @returns {Promise<OrderData>} Updated order data
 */
export async function handleCheckoutSessionCompleted(
  session: any,
  isTest: boolean,
  providedStrapi?: any
): Promise<OrderData> {
  const strapi = getStrapiInstance(providedStrapi);

  const sessionData: CheckoutSessionData = {
    paymentIntent: session.payment_intent,
    paymentLinkId: session.payment_link,
    shipping:
      session.shipping_details || session.customer_details || session?.shipping,
    buyerEmail: session.customer_details?.email,
    isTest,
    sessionId: session.id,
  };

  // Attempt immediate fee retrieval
  const actualStripeFees = await retrieveActualFees(sessionData);

  const metaOrderDocId = session.metadata?.orderDocumentId;
  const metaOrderUuid = session.metadata?.orderUuid;
  const lookupIds = [
    session.id,
    sessionData.paymentLinkId,
    sessionData.paymentIntent,
  ].filter(Boolean);

  const populateFields = [
    'store.users',
    'store.settings',
    'shipping_address',
    'buyer',
    'details',
    'details.product',
    'extensions',
    'payment_attempts',
  ];

  // Find existing order via session metadata first, then stripe_payment_id
  let order =
    metaOrderDocId || metaOrderUuid
      ? await strapi.db.query('api::order.order').findOne({
        where: {
          $or: [
            ...(metaOrderDocId ? [{ documentId: metaOrderDocId }] : []),
            ...(metaOrderUuid ? [{ uuid: metaOrderUuid }] : []),
          ],
        },
        populate: populateFields,
      })
      : null;

  if (!order && lookupIds.length > 0) {
    order = await strapi.db.query('api::order.order').findOne({
      where: {
        stripe_payment_id: { $in: lookupIds },
      },
      populate: populateFields,
    });
  }

  if (!order) {
    console.log('[stripe-webhook-handler]:creating:order');
    const orderData = buildOrderData(session, sessionData, actualStripeFees, 'paid');
    // Link each line back to its product so widgets/downloads resolve on the receipt.
    // Non-fatal: never block creating a paid order on relation/widget resolution.
    if (Array.isArray(orderData?.data?.details) && orderData.data.details.length > 0) {
      try {
        orderData.data.details = await resolveDetailsProductRelations(
          strapi,
          orderData.data.details,
          orderData.data.details
        );
        orderData.data.extensions = await buildOrderWidgetExtensions(
          strapi,
          orderData.data.details,
          []
        );
      } catch (error: any) {
        console.warn('[stripe-webhook-handler] product/widget resolution failed (non-fatal):', error?.message);
      }
    }
    order = await strapi.service('api::order.order').create({
      ...orderData,
      populate: [
        'shipping_address',
        'store',
        'store.users',
        'store.settings',
        'details',
        'details.product',
        'extensions',
      ],
    });
  } else {
    console.log('[stripe-webhook-handler]:updating:order');

    const prevAttempts = Array.isArray(order.payment_attempts)
      ? order.payment_attempts
      : [];
    const newAttempt = {
      timestamp: new Date(),
      buyer_email: sessionData.buyerEmail,
      payment_attempt_status: 'Succeeded',
      reason: '',
      session_id: session.id,
    };

    console.log(`updating:order:${order.documentId}`);

    try {
      const rawDetails =
        Array.isArray(order.details) && order.details.length > 0
          ? order.details
          : (session.line_items?.data ?? []);

      // Heal lines whose product relation wasn't saved at order creation.
      const needsDetailRepair = rawDetails.some((item: any) => !item?.product);
      let orderDetailsForWidgets = rawDetails;
      if (needsDetailRepair) {
        try {
          const resolved = await resolveDetailsProductRelations(strapi, rawDetails, rawDetails);
          // Strip component row ids so the rewrite can't conflict with existing rows.
          orderDetailsForWidgets = resolved.map((item: any) => {
            if (!item || typeof item !== 'object') return item;
            const { id: _id, ...rest } = item;
            return rest;
          });
        } catch (error: any) {
          console.warn('[stripe-webhook-handler] detail product repair failed (non-fatal):', error?.message);
        }
      }

      const extensions = await buildOrderWidgetExtensions(
        strapi,
        orderDetailsForWidgets,
        order.extensions
      );

      const shippingSrc =
        sessionData.shipping?.address ||
        sessionData.shipping ||
        session.customer_details?.address;

      order = await strapi.service('api::order.order').update(order.documentId, {
        populate: [
          'shipping_address',
          'store',
          'store.users',
          'store.settings',
          'details',
          'details.product',
          'extensions',
        ],
        data: {
          order_status: 'paid',
          stripe_payment_id: order.stripe_payment_id || session.id,
          payment_attempts: [...prevAttempts, newAttempt],
          ...(orderDetailsForWidgets !== rawDetails ? { details: orderDetailsForWidgets } : {}),
          ...(extensions !== undefined ? { extensions } : {}),
          shipping_address: {
            name:
              sessionData.shipping?.name ||
              session.customer_details?.name ||
              order?.shipping_address?.name,
            email: sessionData.buyerEmail || order?.shipping_address?.email,
            street: shippingSrc?.line1 || order?.shipping_address?.street,
            street_2: shippingSrc?.line2 || order?.shipping_address?.street_2,
            city: shippingSrc?.city || order?.shipping_address?.city,
            state: shippingSrc?.state || order?.shipping_address?.state,
            zipcode:
              shippingSrc?.postal_code || order?.shipping_address?.zipcode,
            country: shippingSrc?.country || order?.shipping_address?.country,
          },
          extra: {
            ...(order.extra as Record<string, any>),
            stripe_session_id: session.id,
            stripe_payment_intent: sessionData.paymentIntent,
            stripe_actual_fees: actualStripeFees,
          },
        },
      });
      console.log(
        `updated:order:${order.documentId}:status:${order?.order_status}`
      );
    } catch (e) {
      console.error(`error:update:order`, e);
      throw e;
    }
  }

  if (!order) {
    return order;
  }

  // Decrement tracked stock and count amount_sold. Idempotent — the order
  // middleware shares the same `extra.inventory_decremented` claim, so a
  // purchase is applied exactly once no matter which path lands first.
  await applyOrderInventory(strapi, order.documentId);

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
    const emails = new Set(
      storeUsers
        .filter((user: any) => user.confirmed)
        .map((user: any) => user.email)
    );
    const storeSettingsEmail =
      order.store?.settings?.support_email ||
      order.store?.settings?.reply_to_email;

    if (storeSettingsEmail) {
      emails.add(storeSettingsEmail);
    }

    if (emails.size > 0) {
      await notifyStoreOfPurchase({
        strapi,
        order,
        emails: Array.from(emails) as string[],
        store: order.store as any,
      });
    }
  }

  await sendOrderNotification({ strapi, order, store: order.store });

  return order;
}
