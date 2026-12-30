"use strict";
/**
 * Security configuration for Stripe integration
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.SECURITY_CONFIG = exports.VALIDATION = exports.RATE_LIMITS = void 0;
exports.sanitizeForLogging = sanitizeForLogging;
exports.validateProductData = validateProductData;
// Rate limiting configuration
exports.RATE_LIMITS = {
    STRIPE_API_CALLS_PER_MINUTE: 100,
    MAX_PRODUCT_NAME_LENGTH: 250,
    MAX_DESCRIPTION_LENGTH: 10000,
    MAX_IMAGE_URL_LENGTH: 2048,
    MAX_IMAGES_PER_PRODUCT: 8,
};
// Data validation patterns
exports.VALIDATION = {
    ALLOWED_CURRENCIES: ['usd', 'eur', 'gbp', 'cad', 'aud'],
    MIN_PRICE_CENTS: 50, // $0.50 minimum
    MAX_PRICE_CENTS: 99999999, // $999,999.99 maximum
};
// Security logging configuration
exports.SECURITY_CONFIG = {
    LOG_SENSITIVE_DATA: process.env.NODE_ENV === 'development',
};
/**
 * Sanitize data for logging
 */
function sanitizeForLogging(data, fieldName) {
    if (!exports.SECURITY_CONFIG.LOG_SENSITIVE_DATA) {
        if (fieldName.includes('id') || fieldName.includes('key') || fieldName.includes('secret')) {
            return '[REDACTED]';
        }
    }
    if (typeof data === 'string' && data.length > 100) {
        return data.substring(0, 100) + '...';
    }
    return data;
}
/**
 * Validate product data before processing
 */
function validateProductData(product) {
    const errors = [];
    if (!product) {
        errors.push('Product data is required');
        return { valid: false, errors };
    }
    if (!product.documentId) {
        errors.push('Product documentId is required');
    }
    if (!product.name || typeof product.name !== 'string') {
        errors.push('Product name is required and must be a string');
    }
    else if (product.name.length > exports.RATE_LIMITS.MAX_PRODUCT_NAME_LENGTH) {
        errors.push(`Product name too long (max ${exports.RATE_LIMITS.MAX_PRODUCT_NAME_LENGTH} characters)`);
    }
    if (product.description && typeof product.description === 'string' && product.description.length > exports.RATE_LIMITS.MAX_DESCRIPTION_LENGTH) {
        errors.push(`Product description too long (max ${exports.RATE_LIMITS.MAX_DESCRIPTION_LENGTH} characters)`);
    }
    if (Array.isArray(product.prices)) {
        product.prices.forEach((price, index) => {
            if (price.price !== undefined) {
                if (typeof price.price !== 'number' || price.price < 0) {
                    errors.push(`Invalid price at index ${index}: must be a positive number`);
                }
                else {
                    const cents = Math.round(price.price * 100);
                    if (cents < exports.VALIDATION.MIN_PRICE_CENTS || cents > exports.VALIDATION.MAX_PRICE_CENTS) {
                        errors.push(`Price at index ${index} out of valid range ($0.50 - $999,999.99)`);
                    }
                }
            }
            if (price.currency && !exports.VALIDATION.ALLOWED_CURRENCIES.includes(price.currency.toLowerCase())) {
                errors.push(`Invalid currency at index ${index}: ${price.currency}`);
            }
        });
    }
    return { valid: errors.length === 0, errors };
}
