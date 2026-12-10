"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const encrypt_extensions_1 = require("./middlewares/encrypt-extensions");
const price_inventory_changes_1 = require("./middlewares/price-inventory-changes");
const event_reminders_1 = require("./middlewares/event-reminders");
const store_visibility_1 = require("./middlewares/store-visibility");
const startup_status_1 = require("./startup-status");
exports.default = {
    register({ strapi }) {
        console.log('strapi:register', { strapi: strapi?.ctx });
    },
    bootstrap({ strapi }) {
        console.log('[markket]:bootstrap:init');
        if (process.argv.includes('ts:generate-types')) {
            console.log('[markket]: Skipping bootstrap for type generation');
            return;
        }
        console.log('[markket]:bootstrap');
        (0, encrypt_extensions_1.registerMiddleware)({ strapi });
        (0, price_inventory_changes_1.registerMiddleware)({ strapi });
        (0, event_reminders_1.registerEventReminderMiddleware)({ strapi });
        (0, store_visibility_1.registerStoreVisibilityMiddleware)({ strapi });
        strapi.cron.add({
            '*/15 * * * *': async () => {
                try {
                    await (0, event_reminders_1.sendDueEventReminders)(strapi);
                }
                catch (err) {
                    console.error('[EVENT_REMINDER_CRON] Unexpected error:', err.message);
                }
            },
        });
        // Mark the application as ready after bootstrap completes
        startup_status_1.startupStatus.markAsReady();
    },
};
