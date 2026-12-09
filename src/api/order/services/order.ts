/**
 * order service
 */
import { factories } from '@strapi/strapi';

export async function resolveDetailsProductRelations(
  strapi: any,
  sanitizedDetails: unknown,
  rawDetails: unknown
): Promise<unknown> {
  if (!Array.isArray(sanitizedDetails)) {
    return sanitizedDetails;
  }

  const rawList = Array.isArray(rawDetails) ? rawDetails : [];

  return Promise.all(
    sanitizedDetails.map(async (item: any, index: number) => {
      if (!item || typeof item !== 'object') {
        return item;
      }

      const rawItem =
        rawList[index] && typeof rawList[index] === 'object'
          ? rawList[index]
          : {};

      const candidate =
        item.product ??
        rawItem.product ??
        rawItem.product_documentId ??
        rawItem.productDocumentId ??
        rawItem.productId ??
        rawItem.product_id;

      if (!candidate) {
        return item;
      }

      let refValue: string | number | undefined;
      if (typeof candidate === 'string' || typeof candidate === 'number') {
        refValue = candidate;
      } else if (typeof candidate === 'object') {
        const obj = candidate as any;
        const firstConnect = Array.isArray(obj.connect)
          ? obj.connect[0]
          : obj.connect;
        refValue =
          obj.documentId ??
          obj.id ??
          firstConnect?.documentId ??
          firstConnect?.id;
      }

      if (!refValue) {
        return item;
      }

      const numericId = Number(refValue);
      const productRecord = await strapi.db
        .query('api::product.product')
        .findOne({
          where: {
            $or: [
              { documentId: String(refValue) },
              ...(Number.isInteger(numericId) && numericId > 0
                ? [{ id: numericId }]
                : []),
            ],
          },
          select: ['id', 'documentId'],
        });

      if (!productRecord?.documentId) {
        return item;
      }

      return {
        ...item,
        product: productRecord.documentId,
      };
    })
  );
}

export default factories.createCoreService('api::order.order');
