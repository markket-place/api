"use strict";
/**
 * Type definitions for the Extension system
 * Import these types for type-safe extension development
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.createExtension = createExtension;
exports.hasExtensionData = hasExtensionData;
exports.isOdooExtensionData = isOdooExtensionData;
exports.isWebhookExtensionData = isWebhookExtensionData;
exports.isShippingExtensionData = isShippingExtensionData;
// ============================================================================
// Typed Extension Helpers
// ============================================================================
/**
 * Type-safe extension creator
 */
function createExtension(key, config) {
    return {
        key,
        ...config,
        is_active: config.is_active ?? true
    };
}
/**
 * Type guard to check if extension has specific data type
 */
function hasExtensionData(extension, validator) {
    return extension.data !== undefined && validator(extension.data);
}
// ============================================================================
// Example Validators
// ============================================================================
/**
 * Validate Odoo extension data
 */
function isOdooExtensionData(data) {
    return (typeof data === 'object' &&
        typeof data.database === 'string' &&
        typeof data.username === 'string');
}
/**
 * Validate webhook extension data
 */
function isWebhookExtensionData(data) {
    return (typeof data === 'object' &&
        Array.isArray(data.events) &&
        data.events.every((e) => typeof e === 'string'));
}
/**
 * Validate shipping extension data
 */
function isShippingExtensionData(data) {
    return typeof data === 'object';
}
