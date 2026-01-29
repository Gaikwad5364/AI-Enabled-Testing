/**
 * Storage Provider
 * 
 * ═══════════════════════════════════════════════════════════════════
 * SINGLE SOURCE OF TRUTH FOR STORAGE IMPLEMENTATION
 * ═══════════════════════════════════════════════════════════════════
 * 
 * This provider returns the correct storage implementation based on
 * the USE_LOCAL_STORAGE environment variable.
 * 
 * CRITICAL RULES:
 * - GCP SDK is ONLY imported when USE_LOCAL_STORAGE !== 'true'
 * - Local mode NEVER imports or initializes Google Cloud SDK
 * - This is the ONLY file that should import storage implementations
 * 
 * Usage:
 *   import { getStorageProvider } from './providers/StorageProvider.js';
 *   const storage = getStorageProvider();
 */

/**
 * Get the appropriate storage provider based on environment
 * 
 * @returns {Promise<LocalStorageService|GCPStorageService>}
 */
export async function getStorageProvider() {
    const useLocal = process.env.USE_LOCAL_STORAGE === 'true';

    if (useLocal) {
        // Dynamic import to ensure GCP SDK is never loaded in local mode
        const { LocalStorageService } = await import('../local/LocalStorageService.js');
        console.log('🏠 Using LOCAL storage provider');
        return new LocalStorageService();
    } else {
        // Only load GCP SDK when actually needed
        const { GCPStorageService } = await import('../GCPStorageService.js');
        console.log('☁️  Using GCP storage provider');
        return new GCPStorageService();
    }
}

/**
 * Synchronous check for storage mode (for logging/display)
 */
export function getStorageMode() {
    return process.env.USE_LOCAL_STORAGE === 'true' ? 'local' : 'cloud';
}

/**
 * Check if running in local mode
 */
export function isLocalMode() {
    return process.env.USE_LOCAL_STORAGE === 'true';
}

export default { getStorageProvider, getStorageMode, isLocalMode };
