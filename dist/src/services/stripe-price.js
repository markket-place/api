"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncPricesWithStripe = syncPricesWithStripe;
const stripe_1 = require("./stripe");
/**
 * Sync prices with Stripe
 */
async function syncPricesWithStripe(product) {
    const stripeClient = (0, stripe_1.getStripeClient)();
    if (!stripeClient || !product.sku || !Array.isArray(product.prices)) {
        return;
    }
    console.log('[stripe.price.service] Syncing prices with Stripe');
    console.log('[stripe.price.service] Product prices array:', JSON.stringify(product.prices, null, 2));
    const createdPrices = [];
    const skippedPrices = [];
    for (let i = 0; i < product.prices.length; i++) {
        const price = product.prices[i];
        const missingFields = [];
        if (!price.name || typeof price.name !== 'string' || price.name.trim() === '')
            missingFields.push('name');
        if (price.price === undefined || price.price === null || isNaN(price.price) || Number(price.price) <= 0)
            missingFields.push('price');
        if (!price.currency || typeof price.currency !== 'string' || price.currency.trim() === '')
            missingFields.push('currency');
        if (missingFields.length > 0) {
            console.warn(`[stripe.price.service] Skipping price ${i + 1}: missing or invalid fields [${missingFields.join(', ')}]`, price);
            skippedPrices.push({ index: i, reason: `Missing fields: ${missingFields.join(', ')}`, price });
            continue;
        }
        console.log(`[stripe.price.service] Processing price ${i + 1}:`, {
            name: price.name,
            price: price.price,
            stripe_id: price.stripe_id,
            currency: price.currency
        });
        // Safety check: don't process if this looks like incomplete data
        if (price.stripe_id && !price.name && price.price === 0) {
            console.log(`[stripe.price.service] Skipping price ${i + 1}: appears to be incomplete data`);
            skippedPrices.push({ index: i, reason: 'Incomplete data', price });
            continue;
        }
        let needsNewPrice = false;
        let oldPriceId = null;
        if (!price.stripe_id) {
            // No Stripe price exists, create new one
            needsNewPrice = true;
            console.log(`[stripe.price.service] Creating new Stripe price: ${price.name || 'Price ' + (i + 1)}`);
        }
        else {
            // Check if price value has changed by comparing with existing Stripe price
            console.log(`[stripe.price.service] Checking existing price ${price.stripe_id} for changes...`);
            try {
                const existingPrice = await stripeClient.prices.retrieve(price.stripe_id);
                const currentAmount = Math.round(Number(price.price) * 100);
                console.log(`[stripe.price.service] Price comparison:`, {
                    existing: existingPrice.unit_amount,
                    current: currentAmount,
                    changed: existingPrice.unit_amount !== currentAmount
                });
                if (existingPrice.unit_amount !== currentAmount) {
                    needsNewPrice = true;
                    oldPriceId = price.stripe_id;
                    console.log(`[stripe.price.service] Price value changed (${existingPrice.unit_amount} -> ${currentAmount}), creating new price: ${price.name || 'Price ' + (i + 1)}`);
                }
                else {
                    console.log(`[stripe.price.service] Price unchanged, skipping: ${price.name || 'Price ' + (i + 1)}`);
                    skippedPrices.push({ index: i, reason: 'Price unchanged', price });
                }
            }
            catch (error) {
                // If we can't retrieve the existing price, create a new one
                console.warn(`[stripe.price.service] Could not retrieve existing price ${price.stripe_id}, creating new one:`, error.message);
                needsNewPrice = true;
                oldPriceId = price.stripe_id;
            }
        }
        if (needsNewPrice) {
            // Determine product type for tax configuration
            const isDigitalProduct = (product.name || '').toLowerCase().includes('digital');
            const priceData = {
                unit_amount: Math.round(Number(price.price) * 100),
                currency: (price.currency || 'usd').toLowerCase(),
                product: product.sku,
                nickname: price.name || `${product.name} - Price ${i + 1}`,
                ...(price.billing_type === 'recurring' && {
                    recurring: {
                        interval: price.billing_interval,
                        interval_count: price.billing_interval_count || 1
                    }
                }),
                metadata: {
                    strapiProductId: product.documentId || product.id || '',
                    priceIndex: i.toString(),
                    description: price.description || '',
                    lastSyncedAt: new Date().toISOString(),
                    replacedPriceId: oldPriceId || '',
                    productType: isDigitalProduct ? 'digital' : 'physical',
                },
            };
            // Configure tax behavior based on product type
            if (isDigitalProduct) {
                // Digital products - electronically supplied services
                priceData.tax_behavior = 'exclusive';
                // Stripe will auto-detect as electronically supplied
                console.log(`[stripe.price.service] Configuring price for digital product (electronically supplied)`);
            }
            else {
                // Physical products - explicitly configure as tangible goods
                priceData.tax_behavior = 'exclusive';
                console.log(`[stripe.price.service] Configuring price for physical product (tangible goods)`);
            }
            try {
                const stripePrice = await stripeClient.prices.create(priceData);
                console.log('[stripe.price.service] Price created successfully:', stripePrice.id);
                createdPrices.push({ index: i, stripeId: stripePrice.id, price });
                // Archive the old price in Stripe
                if (oldPriceId) {
                    try {
                        await stripeClient.prices.update(oldPriceId, { active: false });
                        console.log('[stripe.price.service] Archived old price:', oldPriceId);
                    }
                    catch (archiveError) {
                        console.warn('[stripe.price.service] Could not archive old price:', archiveError.message);
                    }
                }
                product.prices[i].stripe_id = stripePrice.id;
            }
            catch (error) {
                console.error('[stripe.price.service] Failed to create price:', error);
                skippedPrices.push({ index: i, reason: 'Stripe error', error, price });
            }
        }
    }
    // Summary log
    console.log('[stripe.price.service] Price sync summary:');
    if (createdPrices.length > 0) {
        console.log('  Created prices:', createdPrices.map(p => ({
            index: p.index,
            stripeId: p.stripeId,
            name: p.price.name,
            price: p.price.price
        })));
    }
    if (skippedPrices.length > 0) {
        console.log('  Skipped prices:', skippedPrices.map(p => ({
            index: p.index,
            reason: p.reason,
            name: p.price.name,
            price: p.price.price
        })));
    }
}
;
