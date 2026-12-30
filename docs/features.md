# Features

## 2027

- [ ] api: review role names
- [ ] api: prodigy webhooks
- [ ] api: prodigy create order via API
- [ ] api: pirateship: ops: xls export for pirateship
- [ ] AI: open router decides which action is needed { key: action, } for api to proceed
- [ ] tienda: changing slug affects links and emails, (schema old_slugs)
- [ ] tienda: api: send posthog events to track milestone (users, content posted)
- [ ] tienda: read openSEO data
- [ ] api: stripe, restrict redirect domains
- [ ] admin: review plugins (custom fields, forms, content editors, widgets)
- [ ] cli: publish astro(react)-content reader, skills and template references
- [ ] extensions: publish posthog extension
- [ ] extensions: publish markket strapi commerce extensions (strapi to markket create_links, webhooks, etc)
- [ ] admin: api_keys for devs
- [ ] api: redo webhook reactions to stripe, https://community.strapi.io/marketplace/strapi-5-plugin-for-stripe
- [ ] config: clean up general config objects, urls, colors
- [ ] api: forward email to store owner / notify them, so they could reply directly from their inbox
- [ ] api: whatsapp bot new number
- [ ] api: process inbound email markket.place
- [ ] api: receive form data and send an email to store owner
- [ ] api: order notifies store.user.email or store.notifications_email
- [ ] api: extension design
- [ ] cli: npm tools for astro
- [ ] api: order.order_id for additional charges
- [ ] api: review schema for product, event reviews
- [ ] api: save review in /receipt
- [ ] api: display approved reviews in products
- [ ] api: tienda approve reviews
- [ ] api: calculate shipping differently per preset
- [ ] api: main shipping presets -> store. -> product. -> price.
- [ ] api: generate a label, link, returns json, image or pdf

## 2026

### v0.15.2

- [ ] api: email notification differs by shipping option
- [ ] bug: investigate lily's order had no address
- [ ] api: shipping presets (stamps, USPS 1, USPS 2, etc)

### v0.15.1

- [x] using latest yarn

### v0.15.0

- [x] api: product.ui_options { [string]: string|number }

### v0.14.0

- [x] api: /related endpoints
- [x] api: review categories, category -> products
- [x] api: tienda create store receives categories, csv string, creates categories
- [x] api: tienda include categories in prompt to open router `catgories: x,x,x`

### v0.13.3

- [x] api: fix order.downloads after is paid

### v0.13.0

- [x] api: fix product asscociation in attachments, or return links in oder:uuids

### v.0.12.0

- [x] api: emails uses the colors in the homepage
- [x] api: guest can reply to order.inbox via uuid
- [x] api: hotfix, product association creating order
- [x] api: hotfix, show_content calc bug

### v0.11.1

- [x] api: transactional email design template, streamlined, typographic, serious, pretty, greys and black
- [x] api: hotfix, store created email failing
- [x] api: save shipping, tracking information, endpoint
- [x] api: notify buyer of order change
- [x] api: inbox, notify user of message
- [x] api: endpoint to inbox store, in order details screen
- [x] api: endpoint to view inbox, in order details screen
- [x] api: hotfix: CMS sections enabled, content count

### v.0.10.0

- [x] api: fixed schema attrs in product, events
- [x] api: create stripe_link by order_id respects inventory, shipping options
- [x] api: webhook stripe, reduces inventory, amount_sold
- [x] api: email notification purchase includes attachments (zoho SMTP email send)
- [x] api: recall order_id displays all details
- [x] api: activate open router

### v.0.9.32

- [x] api: email to store owner, ignore attachments
- [x] api: buyer receives attachments in email

### v.0.9.31

[#195](https://github.com/markket-place/api/pull/195/)

- [x] api: order includes product widgets log when paid
- [x] api: order paid, product attachment links in email
- [x] api: product extensions for download, or custom actions
- [x] api: email order receipt missing session_id?=, order_id
- [x] api: order, create draft
- [x] api: order create link by order.uuid
- [x] api: endpoint to view order details, product downloads
- [x] api: Order,Purchase sends an email to slug@markket.place
- [x] api: shipment & handling costs api, basic_per_unit each `{ US: { default, CA: 1 }}`

### v.0.9.30
- [x] api: fix email order receipt
- [x] api: webhook fails to update order as paid

### v0.9.28

[PR#192](https://github.com/markket-place/api/pull/192)

- [x] api: order_status corrections

### v0.9.25

[PR#189](https://github.com/markket-place/api/pull/189)

- [x] api: new Content Type Arbitrary JSON (widgets)
- [x] api: new Content Type Fulfillment (displayed to buyers after purchase)
- [x] h4ck3r: latest strapi version 5.64.0


### v0.9.9
- [x] media attribute in albums for collections
- [x] markket: use cloudflare R2

### v0.9.5
- [x] api: normalize attribute names in schemas
- [x] markket: deploy to laravel cloud

### v0.7.7
- [x] common.prices schema supports stripe.price.recurring options
- [x] order schema supports stripe.price.recurring options

### v0.7.7
- [x] upgraded Strapi to 5.51.2
- [x] store Schema change

### v0.6.7
- [x] hotfix: documentId in inbox thread

### v0.6.66
- [x] stripe webhooks cleanup
- [x] bugfix: codemod in admin panel - updated latest strapi

### v0.5.0

- [x] Receive inbox by mail (slug@markket.place)
- [x] Read inbox in /tienda
- [x] Improve email templates
- [x] Improve standard content (example content, SEO backfill)
- [x] tienda: Open Router AI for backfilling seed data
- [x] api: stripe, sync Event PRICES
- [x] tienda: api: generate keywords with the AI endpoint
- [x] tienda: api: review saving PRICES for products & events
- [x] tienda: payouts: stripe dashboard connection: reconnect and verify account status sync in tienda
- [x] api: stripe, review connect integration
- [x] api: stripe, confirm store relation before connect
- [x] buyer receipt view remains public for checkout follow-up
- [x] tienda and crm content/actions remain authenticated and store-scoped
- [x] buyer can easy reply to order email to send inbox message reply-to slug@markket.place (domain)


### May 2026

- [x] Tienda protected store lifecycle
- [x] Rewrite features board
- [x] starter store seeding no longer auto-creates product/event placeholders
- [x] events accept client timezone and persist UTC safely
- [x] event schema includes `locations` and default timezone `America/New_York`
- [x] SEO autofill strips markdown/rich-text and generates keywords
- [x] `/api/tienda/me?includeContent=true` supports combined cross-store content feed
- [x] dashboard stats cache is persisted and warmed after store create
- [x] store create sends owner congrats email with first-store guidance
- [x] visibility response includes client summary JSON for fast UI decisions
- [x] api: ai: whatsapp bot conversation carries context


## V0 Now: Security + Tienda Foundation

- [x] Tienda resolver and ownership model
- [x] Private endpoint error opacity
- [ ] Internal security alert rail
- [ ] Security and compliance schemas


- [x] Store owner default model
- [x] Fewer canonical endpoints
- [x] Workflow status model


## V1.1 Revenue And Engagement

- [ ] Paid RSVP
- [ ] Recurring subscriptions
- [ ] Newsletter campaign sending

## Ops And Reliability

- [ ] Public endpoint cache
- [ ] Valkey control plane
- [ ] 1k user burst readiness
- [ ] Secretless integration roadmap

## Future

- webhook transaction complete finds store for default orders
- Astro static deployment with hydration cleanup
- read existing tags in posts and display in settings
- SocialPost content-type for scheduling/social feed
- Odoo API to manage marketing lists
- user email verification and account upgrade flows
- `POST /markket/sms` to send SMS or WhatsApp to a user
- content type Review for product reviews and article comments
- content type Appointment for digital product meetings
- customer or subscriber CRM model expansion
- SEO generate endpoint for product, page, article, and store
- save Inbox with associated order
- forward Inbox to Odoo with order or customer context
- forward order to Odoo for participating stores
- order tracking cleanup and title/schema revision
- Odoo webhook application
- product settings overriding store or env fees
- Stripe API usage for richer dashboard displays
- order-driven inventory reduction
- inventory and shipping options in extensions
- newsletter delivery content type via Strapi email
- URL resolver extension to update company contact in Odoo
- product quantity sales limits

## Completed Archive

### 2025

#### December
- [x] new common.schema extras for public optional content [products]
- [x] fix: stripe auditing in order.extra
- [x] Newsletter content-types
- [x] test odoo connection using instance.extensions.credentials
- [x] test sendgrid connection using instance.extensions.credentials
- [x] test odoo connection using store.extensions.credentials
- [x] create Extension schema
- [x] create store.extensions.notifications association

#### November
- [x] store.stats endpoints
- [x] store.settings.transaction_percentage
- [x] create stripe link use store.settings if present

#### October
- [x] verify stripe webhook before proceeding in checkout.complete

#### September
- [x] @strapi 5.24.2 upgrade
- [x] Read store.settings in public
- [x] STRIPE sync products|prices on save using middleware
- [x] Magic link via SMS, whatsapp & url shortner
- [x] Twilio incoming SMS webhook
- [x] URL Shortner content collection & controllers

#### August
- [x] POST markket/email
- [x] PUT store/settings
- [x] new design for homepage
- [x] album grid in homepage
- [x] new design for about us
- [x] new design for products
- [x] new design for product[slug]
- [x] new design for pages
- [x] new design for pages[slug]
- [x] new design for blog
- [x] new design for blog[slug]
- [x] write types to cafecito
- [x] Yo Publi.co - Gazeta
- [x] Quendom record and website https://github.com/dvidsilva/queendom
- [x] Tigerlily Website
- [x] NextJS client in DigitalOcean research
- [x] astro dynamic pages
- [x] login centralized to the API server
- [x] profile page for store fronts, posts, promotions, articles, events
- [x] strapi / astro sitemap review
- [x] start Next.js registration pages for store launch flows
- [x] create a Next.js content access library from scratch
- [x] use Astro API endpoints
- [x] Astro fix Meta.Title and SEO
- [x] product lists and pages from API
- [x] start working in Next.js dashboards
- [x] begin migration to Next.js and shared libraries after proving functionality
- [x] Strapi design system exploration
- [x] block `STRIPE_CUSTOMER_ID: null` from Store endpoint
- [x] bug: categories and users show up in selectors indiscriminately
- [x] fix middleware populate usage in Astro
- [x] use workspaces to publish types and utilities
- [x] Swagger UI
- [x] add Instagram API exploration
- [x] create content type Event, Calendar, and RSVP
- [x] customer resources can go on their own app
- [x] customers can input their own DigitalOcean keys

### 2024

#### November 4
- [x] additional markketplace deployment for dvidsilva

#### October 28
- [x] fix type definitions across the project
- [x] tags page
- [x] create content type Page separate from article semantics
- [x] add SendGrid API key to DigitalOcean before deploy
- [x] recreate MDX posts in admin
- [x] read homepage and about page from markket API
- [x] integrate content layer in markket.place Astro and remove duplicated posts
- [x] bug: category slug can repeat across stores
- [x] page slug does not need to be unique
- [x] read pages dynamically
- [x] read blogs dynamically
