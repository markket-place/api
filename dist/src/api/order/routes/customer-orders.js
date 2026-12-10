"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = {
    routes: [
        {
            method: 'GET',
            path: '/orders/mine',
            handler: 'order.customerOrders',
        },
    ],
};
