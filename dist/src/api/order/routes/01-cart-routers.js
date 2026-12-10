"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    routes: [
        {
            method: 'POST',
            path: '/orders',
            handler: 'order.createGuestOrder',
            config: {
                auth: false,
            },
        },
        {
            method: 'POST',
            path: '/orders/:uuid/stripe-link',
            handler: 'api::order.stripe.createLink',
            config: {
                auth: false,
            }
        },
        {
            method: 'GET',
            path: '/orders/:uuid',
            handler: 'order.findByUuid',
            config: {
                auth: false,
            },
        },
        {
            method: 'PUT',
            path: '/orders/:uuid',
            handler: 'order.updateByUuid',
            config: {
                auth: false,
            },
        },
    ],
};
