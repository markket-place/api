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

**request.body:**

```JSON
{}
```

## PUT /api/orders/:uuid

**request.body:**

```JSON
{}
```
