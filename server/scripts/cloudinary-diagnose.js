// Run from the server folder:  npm run cloudinary:diagnose
// Prints the raw Cloudinary response (status, X-Cld-Error, body) for a tiny signed test upload.
// Secrets are never printed. The 1x1 test image is deleted again if the upload succeeds.
import 'dotenv/config';
import {
  describeCredentials,
  probeCloudinaryUpload,
  isCloudinaryConfigured,
} from '../src/config/cloudinary.js';

console.log('Credentials in use:', JSON.stringify(describeCredentials(), null, 2));

if (!isCloudinaryConfigured()) {
  console.error('\nMissing CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET in server/.env');
  process.exit(1);
}

const result = await probeCloudinaryUpload();
console.log('\nRaw Cloudinary response:', JSON.stringify(result, null, 2));
process.exit(result.httpStatus === 200 ? 0 : 2);
