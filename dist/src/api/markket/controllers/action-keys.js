"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ACTION_KEYS = void 0;
/**
 * Common action keys for actions for reliable reference
 *
 */
exports.ACTION_KEYS = {
    inventoryDecrement: 'product.price.inventory.decrement',
    inventoryChanged: 'product.price.inventory.changed',
    stripeLink: 'stripe.link',
    stripeCheckoutSessionCompleted: 'stripe:checkout.session.completed',
};
