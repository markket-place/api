# Next.js Client Guide: Store Categories and Related Content

This guide covers the dashboard flow for creating a store with categories, managing and assigning categories, and requesting related content for a storefront.

## API origin and authentication

Use the API origin without `/api`, for example `https://api.example.com`. Keep it in a server-only environment variable such as `MARKKET_API_ORIGIN`. Store-management routes require the signed-in user's JWT. Read that token from the app's server-side session and do not expose it through a `NEXT_PUBLIC_*` variable.

The examples use a small server-side helper:

```ts
import 'server-only';

const API_ORIGIN = process.env.MARKKET_API_ORIGIN;
if (!API_ORIGIN) throw new Error('MARKKET_API_ORIGIN is not configured');

async function markketFetch<T>(
  path: string,
  options: {
    token?: string;
    method?: 'GET' | 'POST' | 'PUT';
    body?: unknown;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(new URL(path, API_ORIGIN), {
    method: options.method ?? 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Markket API request failed (${response.status})`);
  }

  return (await response.json()) as T;
}
```

Handle thrown errors in the server action or route handler and show an appropriate message in the UI. Do not treat a failed request as a successful empty result.

## 1. Create a store and seed categories

`POST /api/tienda/stores` creates and publishes the store, associates the signed-in user, and accepts `categories` as a comma-separated string or an array of strings. Put it inside the `data` object:

```ts
type CreateStoreResponse = {
  ok: true;
  store: { documentId: string; slug: string; title: string };
  categories?: {
    created: string[];
    skipped: string[];
    failed: Array<{ name: string; error: string }>;
  };
};

const result = await markketFetch<CreateStoreResponse>('/api/tienda/stores', {
  method: 'POST',
  token: jwtFromServerSession,
  body: {
    data: {
      title: 'Northstar Ceramics',
      slug: 'northstar-ceramics',
      categories: 'Ceramics, Home Goods, Gifts',
    },
  },
});
```

The API also accepts `categories: ['Ceramics', 'Home Goods', 'Gifts']`. It trims names, removes case-insensitive duplicates, and processes at most 20 names (up to 80 characters each). Categories are created for the new store. Existing categories with the same slug already associated with that store are skipped.

Category creation is best-effort: a category failure does not roll back store creation. Inspect `result.categories.failed` when present, then fetch the store's category list to confirm what exists. The `categories` input is not a store field; use the category endpoint below to read the actual category records and their document IDs. The response omits the category summary when no names were supplied.

If OpenRouter starter-content generation is configured, the submitted category names are also included in its prompt. Otherwise the API uses static starter content; category creation still occurs independently.

## 2. List and add categories for a store

Use the store-scoped Tienda content route to list categories visible to the current store. `:ref` may be its slug or document ID:

```ts
type Category = {
  documentId: string;
  name: string;
  slug: string;
  description?: string | null;
  is_active?: boolean;
};

type CategoryListResponse = {
  ok: true;
  data: Category[];
  pagination: { page: number; pageSize: number; total: number; pages: number };
};

const categories = await markketFetch<CategoryListResponse>(
  `/api/tienda/stores/${encodeURIComponent(storeRef)}/content/category?page=1&pageSize=100`,
  { token: jwtFromServerSession },
);
```

The dashboard route returns only categories associated with that store and enforces the user's store access. Categories are shared records, so a category intentionally shared with another store will appear in both stores' lists. Paginate if `pagination.pages` is greater than one.

Create a category directly when the store already exists:

```ts
const created = await markketFetch<{ ok: true; data: Category }>(
  `/api/tienda/stores/${encodeURIComponent(storeRef)}/content/category`,
  {
    method: 'POST',
    token: jwtFromServerSession,
    body: { data: { name: 'Tableware', slug: 'tableware' } },
  },
);
```

The API associates this new category with the route's store. Category `name` and `slug` are required. Use the returned `documentId` for assignments; do not rely on a name or slug as the relation identifier.

To share an existing category with another store the user can access, update it through a store where it is already associated:

```ts
await markketFetch(
  `/api/tienda/stores/${encodeURIComponent(currentStoreRef)}/content/category/${encodeURIComponent(categoryDocumentId)}`,
  {
    method: 'PUT',
    token: jwtFromServerSession,
    body: {
      data: {
        stores: { connect: [{ documentId: otherStoreDocumentId }] },
      },
    },
  },
);
```

The user must have access to every store affected by a category membership update. Use `disconnect` with a store document ID to remove a store association.

## 3. Assign a category to content

Articles, products, and events support one category. Send the relation as `{ documentId }` when creating or updating content:

```ts
await markketFetch(
  `/api/tienda/stores/${encodeURIComponent(storeRef)}/content/event/${encodeURIComponent(eventDocumentId)}`,
  {
    method: 'PUT',
    token: jwtFromServerSession,
    body: {
      data: {
        category: { documentId: categoryDocumentId },
        publishNow: true,
      },
    },
  },
);
```

Use the singular content type in the route: `article`, `product`, or `event`. The category must be associated with the store in the route; for a product or event associated with multiple stores, it must be shared with every linked store. `publishNow: true` publishes the item where publishing is supported. Pages do not have a category relation.

## 4. Request related content for a storefront

Related routes are public-role endpoints; no user JWT is needed, but the Strapi **Public** role must have the corresponding `related` permission enabled:

| Content | Path |
|---|---|
| Products | `/api/products/:documentId/related` |
| Events | `/api/events/:documentId/related` |
| Articles | `/api/articles/:documentId/related` |
| Pages | `/api/pages/:documentId/related` |

Build query strings with `URLSearchParams`:

```ts
type RelatedType = 'products' | 'events' | 'articles' | 'pages';

type RelatedResponse<T> = {
  data: T[];
  meta: { limit: number; total: number; candidateWindow: number };
};

async function getRelated<T>(input: {
  type: RelatedType;
  documentId: string;
  limit?: number;
  storeDocumentId?: string;
  categoryDocumentId?: string;
  includeReferralStores?: boolean;
}): Promise<RelatedResponse<T>> {
  const query = new URLSearchParams({
    limit: String(input.limit ?? 12),
  });
  if (input.storeDocumentId) query.set('storeDocumentId', input.storeDocumentId);
  if (input.categoryDocumentId) query.set('categoryDocumentId', input.categoryDocumentId);
  if (input.includeReferralStores) query.set('includeReferralStores', 'true');

  return markketFetch<RelatedResponse<T>>(
    `/api/${input.type}/${encodeURIComponent(input.documentId)}/related?${query}`,
  );
}
```

`limit` may be 1–50. By default, candidates are from the source item's store(s); same-store matches rank ahead, and category matches are preferred. Set `includeReferralStores=true` to include referral-connected stores. `storeDocumentId` restricts candidates to a specific store. `categoryDocumentId` is a strict category filter for products, events, and articles; pages do not support it. The source item is excluded, and candidates must be published and not explicitly inactive.

The service ranks up to 200 of the most recently updated eligible candidates using store/category match, media, content, and SEO completeness. `meta.total` is the eligible total; it can be larger than the candidate window. Missing or unpublished source items return `404`; invalid query values return `400`.

For the full endpoint behavior and curl examples, see [RELATED_CONTENT_ENDPOINTS.md](./RELATED_CONTENT_ENDPOINTS.md). For the complete dashboard content API reference, see [TIENDA_CONTENT_ENDPOINTS.md](./TIENDA_CONTENT_ENDPOINTS.md).
