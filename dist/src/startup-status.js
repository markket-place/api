"use strict";
/**
 * Simple startup status tracker
 * This helps with deployment platforms like Laravel Cloud that perform
 * health checks during startup
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.startupStatus = void 0;
class StartupStatus {
    constructor() {
        this._isReady = false;
        this._startTime = Date.now();
    }
    markAsReady() {
        this._isReady = true;
        console.log('[STARTUP_STATUS] Application marked as ready');
    }
    isReady() {
        return this._isReady;
    }
    getUptime() {
        return (Date.now() - this._startTime) / 1000;
    }
    getStatus() {
        return {
            ready: this._isReady,
            uptime: this.getUptime()
        };
    }
}
// Export singleton instance
exports.startupStatus = new StartupStatus();
// Also attach to global for easy access
global.startupStatus = exports.startupStatus;
