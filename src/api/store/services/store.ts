/**
 * store service
 */
import { factories } from '@strapi/strapi';
import { getVisibilityFlags } from './dashboard';

export default factories.createCoreService('api::store.store', ({ strapi }) => ({
  /** Recompute and persist store_meta visibility flags for a store. */
  async recomputeVisibility(
    storeId: string,
    accessContext?: { hasAccess?: boolean; isAdmin?: boolean; isOwner?: boolean; user?: any },
    options: { force?: boolean } = { force: true }
  ) {
    return getVisibilityFlags(storeId, accessContext, options);
  },
}));
