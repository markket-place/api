# Related Content Endpoints

Public storefront endpoints for recommending content related to a product, event, article, or page.

## Routes

| Method | Path |
|---|---|
| `GET` | `/api/products/:documentId/related` |
| `GET` | `/api/events/:documentId/related` |
| `GET` | `/api/articles/:documentId/related` |
| `GET` | `/api/pages/:documentId/related` |

Grant the corresponding `related` action to the **Public** role in Settings → Users & Permissions plugin → Roles. The routes do not disable authentication; public access is controlled by role permissions.

## Query parameters

| Parameter | Description |
|---|---|
| `limit` | Number of results, 1–50; defaults to `12`. |
| `storeDocumentId` | Restrict candidates to this store instead of the source content's store(s). |
| `categoryDocumentId` | Strict category filter for articles, products, and events. Pages do not have a category relation. |
| `includeReferralStores` | `true` adds stores linked through `referred` or `referred_by_store`; defaults to `false`. |

The source item is always excluded. Candidates must be published and not explicitly inactive (`is_active: false`). When no store filter is provided, same-store content ranks ahead of referral-store content; matching category ranks ahead within those store groups. Quality ranking then prefers media, substantive descriptions/content, and populated SEO. Ties are stable by most recently updated, then document ID. Ranking is performed over up to the 200 most recently updated eligible candidates; `meta.total` counts all eligible candidates.

Products and events may be associated with multiple stores. Their selected category must be associated with every store linked to the item. Share a category with those stores before assigning it. Article categories must be associated with the article's store.

## Examples

```bash
# Related products in the same store, with category matches ranked first
curl "https://api.example.com/api/products/PRODUCT_DOCUMENT_ID/related?limit=8"

# Include referral-connected stores and constrain results to a category
curl "https://api.example.com/api/events/EVENT_DOCUMENT_ID/related?includeReferralStores=true&categoryDocumentId=CATEGORY_DOCUMENT_ID&limit=6"

# Related pages in an explicitly selected store
curl "https://api.example.com/api/pages/PAGE_DOCUMENT_ID/related?storeDocumentId=STORE_DOCUMENT_ID"
```

Successful responses use `{ "data": [...], "meta": { "limit": 8, "total": 12, "candidateWindow": 200 } }`. Malformed filters or limits return a `400`; missing or unpublished source items return `404`. A well-formed but unknown store/category filter returns an empty result.
