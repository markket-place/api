"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createStripeProduct = createStripeProduct;
exports.updateStripeProductMetadata = updateStripeProductMetadata;
const stripe_1 = require("./stripe");
/**
 * Create a new Stripe product
 */
async function createStripeProduct(product) {
    const stripeClient = (0, stripe_1.getStripeClient)();
    if (!stripeClient) {
        console.warn('[STRIPE_PRODUCT_SERVICE] No Stripe client available');
        return null;
    }
    // Input validation
    if (!product?.name || typeof product.name !== 'string') {
        console.error('[STRIPE_PRODUCT_SERVICE] Invalid or missing product name');
        return null;
    }
    if (product.name.length > 250) {
        console.error('[STRIPE_PRODUCT_SERVICE] Product name too long (max 250 characters)');
        return null;
    }
    console.log('[STRIPE_PRODUCT_SERVICE] Creating Stripe product');
    // Determine if this is a digital product
    const isDigitalProduct = product.name.toLowerCase().includes('digital');
    console.log(`[STRIPE_PRODUCT_SERVICE] Product type detected: ${isDigitalProduct ? 'Digital' : 'Physical'} (based on name: "${product.name}")`);
    const productData = {
        name: product.name,
        description: product.description ? (0, stripe_1.stripsMarkdown)(product.description) : undefined,
        active: product.is_active !== false,
        metadata: {
            strapiId: product.documentId || product.id || '',
            slug: product.slug || '',
            environment: process.env.NODE_ENV || 'development',
            lastSyncedAt: new Date().toISOString(),
            version: '1.0',
            productType: isDigitalProduct ? 'digital' : 'physical',
        },
    };
    // Configure product type and shipping settings
    if (isDigitalProduct) {
        // Digital product configuration
        productData.type = 'service'; // Digital goods are services in Stripe
        console.log('[STRIPE_PRODUCT_SERVICE] Configured as digital product (service type)');
    }
    else {
        // Physical product configuration
        productData.type = 'good'; // Physical goods
        productData.shippable = true;
        // Set package dimensions if available, otherwise use defaults
        if (product.weight || product.dimensions) {
            productData.package_dimensions = {
                height: product.dimensions?.height || 2, // inches
                length: product.dimensions?.length || 8,
                width: product.dimensions?.width || 6,
                weight: product.weight || 4, // ounces
            };
        }
        else {
            // Default package dimensions for physical goods
            productData.package_dimensions = {
                height: 2,
                length: 8,
                width: 6,
                weight: 4,
            };
        }
        console.log('[STRIPE_PRODUCT_SERVICE] Configured as physical product with shipping:', {
            shippable: true,
            dimensions: productData.package_dimensions
        });
    }
    // Add images if available
    if (product.thumbnail?.url) {
        productData.images = [(0, stripe_1.getFullImageUrl)(product.thumbnail.url)];
    }
    else if (product.slides && product.slides.length > 0) {
        productData.images = product.slides
            .filter((slide) => slide.url)
            .slice(0, 8)
            .map((slide) => (0, stripe_1.getFullImageUrl)(slide.url));
    }
    else {
        console.warn('[STRIPE_PRODUCT_SERVICE] No Thumbnail or slides found for product images. Skipping image sync.');
    }
    try {
        const stripeProduct = await stripeClient.products.create(productData);
        console.log('[STRIPE_PRODUCT_SERVICE] Stripe product created successfully', {
            stripeProductId: stripeProduct.id,
            productName: product.name,
        });
        return stripeProduct.id;
    }
    catch (error) {
        console.error('[STRIPE_PRODUCT_SERVICE] Failed to create Stripe product:', error);
        return null;
    }
}
/**
 * Update existing Stripe product metadata (name, description, images)
 */
async function updateStripeProductMetadata(product) {
    const stripeClient = (0, stripe_1.getStripeClient)();
    if (!stripeClient || !product.sku) {
        return;
    }
    try {
        console.log('[STRIPE_PRODUCT_SERVICE] Retrieving existing Stripe product for comparison...');
        const existingProduct = await stripeClient.products.retrieve(product.sku);
        const updateData = {};
        let needsUpdate = false;
        // Check if name changed
        if (product.name && product.name !== existingProduct.name) {
            updateData.name = product.name;
            needsUpdate = true;
            console.log('[STRIPE_PRODUCT_SERVICE] Product name changed:', {
                old: existingProduct.name,
                new: product.name
            });
        }
        const newDescription = product.description ? (0, stripe_1.stripsMarkdown)(product.description) : '';
        const oldDescription = existingProduct.description || '';
        if (newDescription !== oldDescription) {
            updateData.description = newDescription || undefined;
            needsUpdate = true;
            console.log('[markket.stripe]:product.description.truncated');
        }
        const newImages = [];
        if (product.thumbnail?.url) {
            newImages.push((0, stripe_1.getFullImageUrl)(product.thumbnail.url));
        }
        else if (product.slides && product.slides.length > 0) {
            const slideImages = product.slides
                .filter((slide) => slide.url)
                .slice(0, 8)
                .map((slide) => (0, stripe_1.getFullImageUrl)(slide.url));
            newImages.push(...slideImages);
        }
        else {
            console.warn('[STRIPE_PRODUCT_SERVICE] No Thumbnail or slides found for product images. Skipping image update.');
        }
        const existingImages = existingProduct.images || [];
        const imagesChanged = JSON.stringify(newImages.sort()) !== JSON.stringify(existingImages.sort());
        if (imagesChanged && newImages.length > 0) {
            updateData.images = newImages;
            needsUpdate = true;
            console.log('[STRIPE_PRODUCT_SERVICE] Product images changed:', {
                oldCount: existingImages.length,
                newCount: newImages.length
            });
        }
        // Update metadata
        updateData.metadata = {
            ...existingProduct.metadata,
            strapiId: product.documentId || product.id || '',
            slug: product.slug || '',
            lastSyncedAt: new Date().toISOString(),
        };
        if (needsUpdate) {
            console.log('[STRIPE_PRODUCT_SERVICE] Updating Stripe product with new metadata...');
            const updatedProduct = await stripeClient.products.update(product.sku, updateData);
            console.log('[STRIPE_PRODUCT_SERVICE] Stripe product updated successfully:', {
                id: updatedProduct.id,
                name: updatedProduct.name
            });
        }
        else {
            console.log('[STRIPE_PRODUCT_SERVICE] No product metadata changes detected, skipping update');
        }
    }
    catch (error) {
        console.error('[STRIPE_PRODUCT_SERVICE] Failed to update Stripe product metadata:', error);
    }
}
