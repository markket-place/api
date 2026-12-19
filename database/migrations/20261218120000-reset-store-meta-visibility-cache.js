'use strict';

/**
 * Resets stored visibility meta so it is recomputed with the fixed query logic.
 *
 * Background: v0.11.1 counted published content without Strapi v5's `status: 'published'`,
 * so documents() defaulted to draft and counts came back 0. That zeroed every `show_*`
 * flag and persisted it into store_metas. Clearing the cached summary forces the next
 * visibility read to recompute from real content.
 */
module.exports = {
  async up(knex) {
    if (!(await knex.schema.hasTable('store_metas'))) {
      console.log('[migration:reset-store-meta-visibility-cache] store_metas table missing; skipping');
      return;
    }
    if (!(await knex.schema.hasColumn('store_metas', 'summary'))) {
      console.log('[migration:reset-store-meta-visibility-cache] summary column missing; skipping');
      return;
    }

    const updated = await knex('store_metas')
      .whereNotNull('summary')
      .update({
        // Pass an object so knex serializes it once for the json/jsonb column.
        summary: { generated_at: new Date(0).toISOString(), algorithm_version: 0 },
      });

    console.log(`[migration:reset-store-meta-visibility-cache] invalidated ${updated} store_meta rows`);
  },
};
