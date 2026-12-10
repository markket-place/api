"use strict";
/**
 * Stripe actual fees retrieval service.
 *
 * Balance transactions are created asynchronously by Stripe after payment settles.
 * This service handles deferred fee retrieval with retry logic and proper error handling.
 *
 * @module services/stripe-fees-retriever
 * @see https://stripe.com/docs/api/balance_transactions
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.retrieveAndStoreActualFees = retrieveAndStoreActualFees;
exports.deferredFeeRetrieval = deferredFeeRetrieval;
const stripe_1 = require("./stripe");
function getErrorMessage(error) {
    if (error instanceof Error) {
        return error.message;
    }
    if (typeof error === 'string') {
        return error;
    }
    return 'Unknown error';
}
function maskId(id) {
    return `${id.slice(0, 10)}...`;
}
async function resolveBalanceTransaction(stripe, paymentIntentId) {
    const pi = await stripe.paymentIntents.retrieve(paymentIntentId, {
        expand: ['latest_charge.balance_transaction'],
    });
    let charge = pi.latest_charge && typeof pi.latest_charge !== 'string'
        ? pi.latest_charge
        : null;
    // Fallback: fetch latest charge for the PaymentIntent if not expanded
    if (!charge) {
        const charges = await stripe.charges.list({
            payment_intent: paymentIntentId,
            limit: 1,
        });
        charge = charges.data[0] ?? null;
    }
    if (!charge) {
        return { balanceTxn: null, charge: null };
    }
    // 1. Already expanded on latest_charge
    if (charge.balance_transaction && typeof charge.balance_transaction !== 'string') {
        return { balanceTxn: charge.balance_transaction, charge };
    }
    // 2. Retrieve directly by balance_transaction ID string (txn_...)
    if (typeof charge.balance_transaction === 'string' && charge.balance_transaction) {
        const txn = await stripe.balanceTransactions.retrieve(charge.balance_transaction);
        return { balanceTxn: txn, charge };
    }
    // 3. Query balance transactions by charge ID (ch_...), not PaymentIntent ID (pi_...)
    const balanceTxns = await stripe.balanceTransactions.list({
        source: charge.id,
        limit: 1,
    });
    return { balanceTxn: balanceTxns.data[0] ?? null, charge };
}
/**
 * Retrieve and store actual Stripe fees for an order.
 *
 * Fetches balance transaction data from Stripe and updates the order
 * with actual fees charged (may differ from estimates).
 *
 * @async
 * @param {string} orderId - Order document ID
 * @param {string} paymentIntent - Stripe payment intent ID
 * @param {boolean} isTest - Use test client
 * @returns {Promise<void>}
 * @example
 * await retrieveAndStoreActualFees('order_doc_123', 'pi_123abc', false);
 */
async function retrieveAndStoreActualFees(orderId, paymentIntent, isTest = false) {
    if (!orderId || !paymentIntent) {
        console.log('[FEES_RETRIEVER] Missing required parameters', {
            hasOrderId: Boolean(orderId),
            hasPaymentIntent: Boolean(paymentIntent),
        });
        return;
    }
    const mode = isTest ? 'test' : 'production';
    const orderRef = maskId(orderId);
    const piRef = maskId(paymentIntent);
    try {
        const stripe = (0, stripe_1.getStripeClient)(isTest);
        if (!stripe) {
            console.warn('[FEES_RETRIEVER] Stripe client not available', {
                mode,
                client: null,
            });
            return;
        }
        console.log('[FEES_RETRIEVER] Attempting fee retrieval', {
            orderId: orderRef,
            paymentIntent: piRef,
            mode,
            timestamp: new Date().toISOString(),
        });
        const { balanceTxn, charge } = await resolveBalanceTransaction(stripe, paymentIntent);
        if (balanceTxn) {
            const actualStripeFees = {
                fees_cents: balanceTxn.fee,
                fees_usd: (balanceTxn.fee / 100).toFixed(2),
                net_cents: balanceTxn.net,
                net_usd: (balanceTxn.net / 100).toFixed(2),
                amount_cents: balanceTxn.amount,
                amount_usd: (balanceTxn.amount / 100).toFixed(2),
                retrieved_at: new Date().toISOString(),
                source: 'balance_transaction',
            };
            await updateOrderWithFees(orderId, actualStripeFees, 'success');
            return;
        }
        if (charge) {
            const netAmount = charge.amount - (charge.amount_refunded || 0);
            const pendingFees = {
                fees_cents: 0,
                fees_usd: '0.00',
                net_cents: netAmount,
                net_usd: (netAmount / 100).toFixed(2),
                amount_cents: charge.amount,
                amount_usd: (charge.amount / 100).toFixed(2),
                retrieved_at: new Date().toISOString(),
                source: 'charge_lookup',
            };
            console.log('[FEES_RETRIEVER] Charge data retrieved (fees pending balance transaction)', {
                orderId: orderRef,
                chargeId: maskId(charge.id),
                chargeAmount: pendingFees.amount_usd,
                netAmount: pendingFees.net_usd,
                note: 'Stripe fee details available via balance_transaction only',
            });
            await updateOrderWithFees(orderId, pendingFees, 'pending');
            return;
        }
        console.log('[FEES_RETRIEVER] No fee data available yet - will retry', {
            orderId: orderRef,
            paymentIntent: piRef,
            mode,
            reason: 'Balance transactions and charges not yet available',
        });
    }
    catch (error) {
        const message = getErrorMessage(error);
        console.error('[FEES_RETRIEVER] Fee retrieval failed', {
            orderId: orderRef,
            mode,
            error: message,
        });
        await markRetrievalFailure(orderId, message);
    }
}
/**
 * Update order with retrieved fees.
 *
 * @async
 * @private
 * @param {string} orderId - Order document ID
 * @param {ActualStripeFees} fees - Fees data to store
 * @param {FeeRetrievalStatus} status - Retrieval status
 * @returns {Promise<void>}
 */
async function updateOrderWithFees(orderId, fees, status = 'success') {
    const orderRef = maskId(orderId);
    try {
        const order = await strapi.documents('api::order.order').findOne({
            documentId: orderId,
        });
        if (!order) {
            console.warn('[FEES_RETRIEVER] Order not found', {
                orderId: orderRef,
            });
            return;
        }
        const existingExtra = order.extra && typeof order.extra === 'object'
            ? order.extra
            : {};
        const updatedExtra = {
            ...existingExtra,
            stripe_actual_fees: fees,
            fees_retrieval_status: status,
        };
        await strapi.documents('api::order.order').update({
            documentId: orderId,
            data: {
                extra: updatedExtra,
            },
        });
        console.log('[FEES_RETRIEVER] Order updated successfully', {
            orderId: orderRef,
            status,
            feesUsd: fees.fees_usd,
            netUsd: fees.net_usd,
            amountUsd: fees.amount_usd,
        });
    }
    catch (error) {
        console.error('[FEES_RETRIEVER] Failed to update order', {
            orderId: orderRef,
            error: getErrorMessage(error),
        });
        throw error;
    }
}
/**
 * Mark order as having failed fee retrieval.
 *
 * @async
 * @private
 * @param {string} orderId - Order document ID
 * @param {string} errorMessage - Error message to store
 * @returns {Promise<void>}
 */
async function markRetrievalFailure(orderId, errorMessage) {
    const orderRef = maskId(orderId);
    try {
        const order = await strapi.documents('api::order.order').findOne({
            documentId: orderId,
        });
        if (!order) {
            console.warn('[FEES_RETRIEVER] Could not mark failure - order not found', {
                orderId: orderRef,
            });
            return;
        }
        const existingExtra = order.extra && typeof order.extra === 'object'
            ? order.extra
            : {};
        const updatedExtra = {
            ...existingExtra,
            fees_retrieval_status: 'failed',
            fees_retrieval_error: errorMessage,
            fees_retrieval_attempted_at: new Date().toISOString(),
        };
        await strapi.documents('api::order.order').update({
            documentId: orderId,
            data: {
                extra: updatedExtra,
            },
        });
        console.log('[FEES_RETRIEVER] Marked order as failed fee retrieval', {
            orderId: orderRef,
            error: errorMessage,
        });
    }
    catch (updateError) {
        console.error('[FEES_RETRIEVER] Failed to mark retrieval error', {
            orderId: orderRef,
            originalError: errorMessage,
            updateError: getErrorMessage(updateError),
        });
    }
}
/**
 * Schedule deferred fee retrieval with configurable delay.
 *
 * Non-blocking operation that retries fee retrieval after a specified delay.
 * Useful when balance transactions are not immediately available.
 *
 * @async
 * @param {string} orderId - Order document ID
 * @param {string} paymentIntent - Stripe payment intent ID
 * @param {boolean} [isTest=false] - Use test client
 * @param {number} [delayMs=2000] - Delay before retry in milliseconds
 * @returns {Promise<void>}
 * @example
 * await deferredFeeRetrieval('order_123', 'pi_123', false, 2000);
 */
async function deferredFeeRetrieval(orderId, paymentIntent, isTest = false, delayMs = 2000) {
    if (!orderId || !paymentIntent) {
        return;
    }
    const mode = isTest ? 'test' : 'production';
    const orderRef = maskId(orderId);
    console.log('[FEES_RETRIEVER] Scheduling deferred retrieval', {
        orderId: orderRef,
        paymentIntent: maskId(paymentIntent),
        mode,
        delayMs,
        scheduledFor: new Date(Date.now() + delayMs).toISOString(),
    });
    const timer = setTimeout(() => {
        console.log('[FEES_RETRIEVER] Executing deferred retrieval', {
            orderId: orderRef,
            mode,
        });
        void retrieveAndStoreActualFees(orderId, paymentIntent, isTest).catch((error) => {
            console.error('[FEES_RETRIEVER] Deferred retrieval exception', {
                orderId: orderRef,
                mode,
                error: getErrorMessage(error),
            });
        });
    }, delayMs);
    // Allow Node process to exit cleanly if only a retry timer is pending
    timer.unref?.();
}
