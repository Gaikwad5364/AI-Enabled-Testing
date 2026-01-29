/**
 * Metadata Provider
 * 
 * ═══════════════════════════════════════════════════════════════════
 * SINGLE SOURCE OF TRUTH FOR METADATA STORE IMPLEMENTATION
 * ═══════════════════════════════════════════════════════════════════
 * 
 * This provider returns the correct metadata store based on
 * the USE_LOCAL_STORAGE environment variable.
 * 
 * CRITICAL RULES:
 * - Firestore SDK is ONLY imported when USE_LOCAL_STORAGE !== 'true'
 * - Local mode NEVER imports or initializes Google Cloud SDK
 * - This is the ONLY file that should import metadata implementations
 * 
 * Usage:
 *   import { getMetadataStore } from './providers/MetadataProvider.js';
 *   const metadata = getMetadataStore();
 */

/**
 * Get the appropriate metadata store based on environment
 * 
 * @returns {Promise<LocalMetadataStore|FirestoreService>}
 */
export async function getMetadataStore() {
    const useLocal = process.env.USE_LOCAL_STORAGE === 'true';

    if (useLocal) {
        // Dynamic import to ensure Firestore SDK is never loaded in local mode
        const { LocalMetadataStore } = await import('../local/LocalMetadataStore.js');
        console.log('🏠 Using LOCAL metadata store');
        return new LocalMetadataStore();
    } else {
        // Only load Firestore SDK when actually needed
        const { FirestoreService } = await import('../FirestoreService.js');
        console.log('☁️  Using FIRESTORE metadata store');
        return new FirestoreService();
    }
}

/**
 * Synchronous check for metadata mode (for logging/display)
 */
export function getMetadataMode() {
    return process.env.USE_LOCAL_STORAGE === 'true' ? 'local' : 'firestore';
}

/**
 * Check if running in local mode
 */
export function isLocalMode() {
    return process.env.USE_LOCAL_STORAGE === 'true';
}

export default { getMetadataStore, getMetadataMode, isLocalMode };
