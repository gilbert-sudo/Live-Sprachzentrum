/**
 * One-time Database & Cloudinary Migration Script
 * Copies all MongoDB collections (users, students, classrooms, homeworks,
 * libraryitems, leveltestresults, etc.) from OLD_MONGO_URI to NEW_MONGO_URI,
 * and optionally migrates Cloudinary media URLs to the new Cloudinary account.
 *
 * Usage:
 *   $env:OLD_MONGO_URI="mongodb+srv://..."
 *   $env:NEW_MONGO_URI="mongodb+srv://..."
 *   node scripts/migrateAccountData.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;

const OLD_MONGO_URI = process.env.OLD_MONGO_URI || process.env.MONGO_URI;
const NEW_MONGO_URI = process.env.NEW_MONGO_URI;

const NEW_CLOUDINARY_CLOUD_NAME = process.env.NEW_CLOUDINARY_CLOUD_NAME;
const NEW_CLOUDINARY_API_KEY = process.env.NEW_CLOUDINARY_API_KEY;
const NEW_CLOUDINARY_API_SECRET = process.env.NEW_CLOUDINARY_API_SECRET;

const hasNewCloudinary = Boolean(
  NEW_CLOUDINARY_CLOUD_NAME && NEW_CLOUDINARY_API_KEY && NEW_CLOUDINARY_API_SECRET
);

if (hasNewCloudinary) {
  cloudinary.config({
    cloud_name: NEW_CLOUDINARY_CLOUD_NAME,
    api_key: NEW_CLOUDINARY_API_KEY,
    api_secret: NEW_CLOUDINARY_API_SECRET
  });
}

async function migrateCloudinaryUrl(url, folder = 'Live Sprach Zentrum/Migrated') {
  if (!hasNewCloudinary || typeof url !== 'string') return url;
  if (!url.includes('res.cloudinary.com/') || url.includes(`res.cloudinary.com/${NEW_CLOUDINARY_CLOUD_NAME}/`)) {
    return url;
  }
  try {
    const isRaw = url.includes('/raw/upload/') || /\.(pdf|doc|docx|xls|xlsx|ppt|pptx)$/i.test(url);
    const result = await cloudinary.uploader.upload(url, {
      folder,
      resource_type: isRaw ? 'raw' : 'auto'
    });
    console.log(`  [Cloudinary] Migrated: ${url} -> ${result.secure_url}`);
    return result.secure_url;
  } catch (err) {
    console.warn(`  [Cloudinary] Warning: Could not migrate ${url}: ${err.message}`);
    return url;
  }
}

async function runMigration() {
  if (!OLD_MONGO_URI || !NEW_MONGO_URI) {
    console.error('❌ Error: Both OLD_MONGO_URI and NEW_MONGO_URI environment variables are required.');
    console.error('Example:');
    console.error('  $env:OLD_MONGO_URI="mongodb+srv://old_user:pass@..."');
    console.error('  $env:NEW_MONGO_URI="mongodb+srv://new_user:pass@..."');
    console.error('  node scripts/migrateAccountData.js');
    process.exit(1);
  }

  if (OLD_MONGO_URI === NEW_MONGO_URI) {
    console.error('❌ Error: OLD_MONGO_URI and NEW_MONGO_URI are identical.');
    process.exit(1);
  }

  console.log('🔌 Connecting to source (OLD) and destination (NEW) MongoDB clusters...');
  const oldConn = await mongoose.createConnection(OLD_MONGO_URI).asPromise();
  const newConn = await mongoose.createConnection(NEW_MONGO_URI).asPromise();

  try {
    const collections = await oldConn.db.listCollections().toArray();
    console.log(`📦 Found ${collections.length} collections in source database.`);

    for (const colInfo of collections) {
      const colName = colInfo.name;
      if (colName.startsWith('system.')) continue;

      const sourceCol = oldConn.db.collection(colName);
      const targetCol = newConn.db.collection(colName);

      const docs = await sourceCol.find({}).toArray();
      console.log(`\n➡️  Migrating collection '${colName}' (${docs.length} documents)...`);

      let upsertedCount = 0;
      for (const doc of docs) {
        if (hasNewCloudinary) {
          if (doc.photo && typeof doc.photo === 'string') {
            doc.photo = await migrateCloudinaryUrl(doc.photo, 'live-sprachzentrum/avatars');
          }
          if (doc.url && typeof doc.url === 'string') {
            doc.url = await migrateCloudinaryUrl(doc.url, 'Live Sprach Zentrum/Library');
          }
          if (doc.coverUrl && typeof doc.coverUrl === 'string') {
            doc.coverUrl = await migrateCloudinaryUrl(doc.coverUrl, 'Live Sprach Zentrum/Covers');
          }
        }

        await targetCol.replaceOne({ _id: doc._id }, doc, { upsert: true });
        upsertedCount++;
      }

      console.log(`✅ Completed '${colName}': ${upsertedCount}/${docs.length} documents synced.`);
    }

    console.log('\n🎉 Database migration completed successfully!');
  } catch (err) {
    console.error('❌ Migration failed:', err);
    process.exitCode = 1;
  } finally {
    await oldConn.close();
    await newConn.close();
  }
}

runMigration();
