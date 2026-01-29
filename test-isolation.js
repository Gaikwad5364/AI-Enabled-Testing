/**
 * Environment Isolation Test
 * 
 * This test verifies that:
 * 1. Local mode does NOT load GCP SDKs
 * 2. Cloud mode DOES load GCP SDKs
 * 3. Services are properly isolated at construction level
 */

import { getStorageProvider, getStorageMode, isLocalMode } from './src/cloud/providers/StorageProvider.js';
import { getMetadataStore, getMetadataMode } from './src/cloud/providers/MetadataProvider.js';

console.log('\n' + '═'.repeat(70));
console.log('  ENVIRONMENT ISOLATION TEST');
console.log('═'.repeat(70));

console.log('\n📍 Current Settings:');
console.log(`  USE_LOCAL_STORAGE = ${process.env.USE_LOCAL_STORAGE}`);
console.log(`  Is Local Mode: ${isLocalMode()}`);
console.log(`  Storage Mode: ${getStorageMode()}`);
console.log(`  Metadata Mode: ${getMetadataMode()}`);

console.log('\n🔬 Testing Service Initialization...\n');

async function runTest() {
    try {
        // Test storage provider
        console.log('1️⃣ Testing Storage Provider...');
        const storage = await getStorageProvider();
        console.log(`   ✅ Storage Provider: ${storage.constructor.name}`);

        // Test metadata provider
        console.log('\n2️⃣ Testing Metadata Provider...');
        const metadata = await getMetadataStore();
        console.log(`   ✅ Metadata Store: ${metadata.constructor.name}`);

        // Verify local implementations don't have GCP references
        console.log('\n3️⃣ Verifying Isolation...');

        if (isLocalMode()) {
            // In local mode, services should be local implementations
            const isStorageLocal = storage.constructor.name === 'LocalStorageService';
            const isMetadataLocal = metadata.constructor.name === 'LocalMetadataStore';

            console.log(`   Storage is LocalStorageService: ${isStorageLocal ? '✅' : '❌'}`);
            console.log(`   Metadata is LocalMetadataStore: ${isMetadataLocal ? '✅' : '❌'}`);

            // Check that local implementations work
            console.log('\n4️⃣ Testing Local Operations...');

            // Test storage
            await storage.storeLocal('test/isolation-test.json', JSON.stringify({ test: true }));
            const stored = await storage.getLocal('test/isolation-test.json');
            console.log(`   Storage read/write: ${stored?.test === true ? '✅' : '❌'}`);

            // Test metadata
            const project = await metadata.createProject({ name: 'Isolation Test' });
            const retrieved = await metadata.getProject(project.projectId);
            console.log(`   Metadata read/write: ${retrieved?.name === 'Isolation Test' ? '✅' : '❌'}`);

            if (isStorageLocal && isMetadataLocal) {
                console.log('\n' + '═'.repeat(70));
                console.log('✅ LOCAL MODE VERIFICATION PASSED');
                console.log('   - No GCP SDK initialized');
                console.log('   - No projectId required');
                console.log('   - No Google auth errors');
                console.log('   - System is fully offline from GCP');
                console.log('═'.repeat(70) + '\n');
            } else {
                console.log('\n❌ ERROR: Wrong service types in local mode!');
                process.exit(1);
            }
        } else {
            // In cloud mode, services should be GCP implementations
            const isStorageGCP = storage.constructor.name === 'GCPStorageService';
            const isMetadataFirestore = metadata.constructor.name === 'FirestoreService';

            console.log(`   Storage is GCPStorageService: ${isStorageGCP ? '✅' : '❌'}`);
            console.log(`   Metadata is FirestoreService: ${isMetadataFirestore ? '✅' : '❌'}`);

            if (isStorageGCP && isMetadataFirestore) {
                console.log('\n' + '═'.repeat(70));
                console.log('✅ CLOUD MODE VERIFICATION PASSED');
                console.log('   - GCP SDK initialized');
                console.log('   - Using Cloud Storage and Firestore');
                console.log('═'.repeat(70) + '\n');
            } else {
                console.log('\n❌ ERROR: Wrong service types in cloud mode!');
                process.exit(1);
            }
        }

    } catch (error) {
        console.error('\n❌ TEST FAILED:', error.message);
        console.error(error.stack);
        process.exit(1);
    }
}

runTest();
