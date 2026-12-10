"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const notification_1 = require("../../markket/services/notification");
exports.default = (config, { strapi }) => {
    return async (context, next) => {
        await next();
        const responseRsvp = context.body?.data;
        const rsvpDocumentId = responseRsvp?.documentId;
        if (!rsvpDocumentId) {
            return;
        }
        const rsvp = await strapi.documents('api::rsvp.rsvp').findOne({
            documentId: rsvpDocumentId,
            populate: ['event', 'event.stores', 'store', 'store.settings', 'store.favicon', 'user'],
        });
        if (!rsvp?.email || !rsvp?.event) {
            return;
        }
        // Prefer the direct store relation; fall back to deriving from event.stores
        const store = rsvp.store || (Array.isArray(rsvp.event?.stores) ? rsvp.event.stores[0] : null);
        await (0, notification_1.sendRSVPNotification)({ strapi, rsvp, event: rsvp.event, store });
    };
};
