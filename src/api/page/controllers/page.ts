/**
 * page controller
 */

import { factories } from '@strapi/strapi'
import { getRelatedContent } from '../../../services/related-content';

export default factories.createCoreController('api::page.page', ({ strapi }) => ({
  async related(ctx) {
    return getRelatedContent(strapi, ctx, 'page');
  },
}));
