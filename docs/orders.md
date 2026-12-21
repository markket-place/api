# Orders API

Create orders is open for guest users to store a cart

## POST /api/orders

**request.body:**

```JSON
{
  "data": {
    "store_id": "your-store-document-id",
    "currency": "USD",
    "amount": 35.00,
    "details": [{ "product": 1, "quantity": 1, "price": 35.00 }]
  }
}
```

## GET /api/orders/:uuid

Returns the order plus a buyer-facing `downloads` array derived from product widgets:

```JSON
{
  "data": {
    "uuid": "order-uuid",
    "downloads": [
      {
        "name": "ebook.pdf",
        "url": "https://example.com/ebook.pdf",
        "mime": "application/pdf",
        "kind": "file",
        "widget": "download_pdf",
        "product_document_id": "product-document-id"
      }
    ]
  }
}
```

Raw `extensions` stay server-side (stripped from responses). Downloads include product-widget media files and links from `items[].url` (or `href` / `link`). The list is empty until the order is paid, complete, or shipped.

The seller purchase notification email links directly to the order in the store CRM at `/tienda/{storeSlug}/crm/orders/{orderUuid}`, where the seller can open its inbox thread.

## PUT /api/orders/:uuid

**request.body:**

```JSON
{}
```

## POST orders/:uuid/stripe-link

```TS
const res = await fetch(`${MARKKET_URL}/api/orders/${orderUuid}/stripe-link`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
});
const { url } = await res.json();
if (url) {
  window.location.assign(url);
}
```

```JSON
{}
```

## GET /api/orders/:uuid/inbox

Returns inbox messages for an order (thread keyed by `order::<documentId>`).

## POST /api/orders/:uuid/inbox

Store-side message to the buyer for an order. Requires a logged-in user with store access.

**request.body:**

```JSON
{
  "data": {
    "message": "USPS 9400... estimated Dec 22",
    "attachmentIds": [12],
    "draft": false
  }
}
```

Sends an email to the buyer with a link to the storefront receipt (`https://{store_slug}.markket.place/receipt?order_id={uuid}&session_id={sessionId}`, or `/{store_slug}/receipt` on localhost/custom domains) and stores the message in the order inbox. `draft: true` saves without sending or emailing.

## POST /api/orders/:uuid/inbox/reply

Guest/buyer reply on the order thread. Public (uuid-keyed, same capability model as `GET /api/orders/:uuid`): no account required.

**request.body:**

```JSON
{
  "data": {
    "message": "Thanks, got it!"
  }
}
```

Stores an `incoming` message on the order thread and notifies the store side (owner + store users + store support/reply-to email). Attachments are not accepted on this public route. Rate limited to 10 messages/minute per order uuid.

## GET /api/orders/:uuid/shipment

Returns the latest shipment (carrier, tracking code/link, status, dates) for the buyer receipt / order details screen.

## POST /api/orders/:uuid/shipment

Save or update shipment and tracking info. Requires a logged-in user with store access.

**request.body:**

```JSON
{
  "data": {
    "carrier": "USPS",
    "trackingCode": "9400...",
    "trackingLink": "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400...",
    "shipment_status": "in_transit",
    "shippedDate": "2026-12-17",
    "estimatedDeliveryDate": "2026-12-22",
    "shippingCost": 8.5,
    "mark_order_shipped": true
  }
}
```

`mark_order_shipped: true` moves a `paid` order to `shipped`.

## POST /api/orders/:uuid/notify

Explicit seller action: notify the buyer of an order change (separate from saving shipment/status). Requires a logged-in user with store access.

**request.body:**

```JSON
{
  "data": {
    "message": "Label printed, dropping off at USPS today.",
    "include_shipment": true,
    "previous_status": "paid"
  }
}
```

- Sends the buyer an email with the current status, latest shipment/tracking (unless `include_shipment: false`) and a link to the receipt.
- Mirrors the update into the order inbox thread so it appears on the receipt screen.
- Status notifications are de-duplicated via `order.extra.buyer_notified_statuses`; a custom `message` always sends.

## POST /api/orders/:uuid/shipment

`POST /api/orders/:uuid/shipment` only saves tracking info; it does not email the buyer. Call `POST /api/orders/:uuid/notify` when you want to tell them.

## POST /api/inbox/attachments

Upload one file for a message. Requires a logged-in user. Multipart form with field `file`.

Returns `{ "data": { "id": 12, "name": "label.pdf", "url": "...", "mime": "application/pdf" } }`.

Pass the returned id in `attachmentIds` when sending via `POST /api/inbox/outbound`, `POST /api/inbox/thread/:threadId/outbound`, or `POST /api/orders/:uuid/inbox`. Attachments are stored on the inbox message, included in the outgoing email, and returned in inbox/thread responses.

---

# Store visibility flags & content counts

`GET /api/stores/:id/visibility` (public) returns section flags computed from published content:

- `show_blog` — at least one **published** article (or a published, active page with a blog magic slug: `blog`, `articles`, `articulos`, `noticias`).
- `show_shop` — at least one **published** product that is not `is_active: false` (or a shop magic page).
- `show_events` — at least one **published** event that is not `is_active: false` (or an events magic page).
- `show_about` — published, active page with an about magic slug (`about`, `acerca`, `sobre`, `nosotros`).
- `show_newsletter` — published, active page with a newsletter magic slug (`newsletter`, `subscribe`, `suscribirse`).
- `show_home` — published, active page with a home magic slug (`home`, `inicio`, `portada`) or any published page.

`is_active` is treated as active when `true` or unset (`null`); only an explicit `false` hides content. Drafts never count.

Results are cached in `store_metas` with an algorithm version and a 30-minute TTL. Content/store changes invalidate the cache automatically.

## POST /api/stores/:id/visibility/recompute

Rebuild the store's cached flags immediately. Requires a logged-in user with store access.

```bash
curl -X POST "$API/stores/<store>/visibility/recompute" -H "Authorization: Bearer <jwt>"
```

Bulk rebuild for all stores (local script, boots Strapi):

```bash
node scripts/recompute-store-meta.js
STORE_REF=my-store-slug node scripts/recompute-store-meta.js
```

A migration (`20261218120000-reset-store-meta-visibility-cache.js`) also clears stale cached flags from before the fix, so the next visibility read recomputes automatically.
