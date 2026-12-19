import { v2 as cloudinary } from 'cloudinary';
import { ApiError } from '../utils/ApiError.js';

export const PRODUCT_IMAGE_FOLDER = 'smart-inventory/products';
export const MAX_PRODUCT_IMAGES = 5;

export const isCloudinaryConfigured = () => {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  return Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET);
};

const configureCloudinary = () => {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
};

// ---------------------------------------------------------------------------
// TEMPORARY DIAGNOSTICS (safe to remove once the Cloudinary 403 is resolved)
//
// The Cloudinary SDK only parses the response body for HTTP 200/400/401/404/420/429/500.
// For any other status (such as 403) it throws away the body and returns just
// "Server returned unexpected status code - 403", hiding the real reason that Cloudinary
// sends in the `X-Cld-Error` header / response body. probeCloudinaryUpload() repeats a
// tiny signed upload by hand to capture that raw response.
// Secrets are never logged: API key is masked, the API secret is only reported by length.
// ---------------------------------------------------------------------------
const isDebugEnabled = () => String(process.env.CLOUDINARY_DEBUG || '').toLowerCase() === 'true';
const shouldIncludeDetailInResponse = () =>
  isDebugEnabled() || process.env.NODE_ENV === 'development';

const redact = (text) => {
  let out = String(text ?? '');
  for (const secret of [process.env.CLOUDINARY_API_SECRET, process.env.CLOUDINARY_API_KEY]) {
    if (secret && secret.trim()) out = out.split(secret.trim()).join('***');
  }
  return out;
};

export const describeCredentials = () => {
  const name = process.env.CLOUDINARY_CLOUD_NAME || '';
  const key = process.env.CLOUDINARY_API_KEY || '';
  const secret = process.env.CLOUDINARY_API_SECRET || '';
  const warnings = [];
  const check = (label, value) => {
    if (value !== value.trim()) warnings.push(`${label} has leading/trailing whitespace`);
    if (/["'\r\n]/.test(value)) warnings.push(`${label} contains a quote or line-break character`);
  };
  check('CLOUDINARY_CLOUD_NAME', name);
  check('CLOUDINARY_API_KEY', key);
  check('CLOUDINARY_API_SECRET', secret);
  if (key && !/^\d+$/.test(key.trim())) warnings.push('CLOUDINARY_API_KEY should be digits only');

  return {
    cloudName: name,
    apiKey: key ? `${key.trim().slice(0, 4)}… (${key.trim().length} chars)` : '(missing)',
    apiSecret: secret ? `(set, ${secret.trim().length} chars)` : '(missing)',
    warnings,
  };
};

const TINY_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

/**
 * Repeats a tiny signed upload with the same folder/transformation options as the real upload
 * and returns the raw HTTP status, Cloudinary's X-Cld-Error header and the response body.
 */
export const probeCloudinaryUpload = async (folder = PRODUCT_IMAGE_FOLDER) => {
  if (!isCloudinaryConfigured()) return { skipped: 'Cloudinary env vars are missing' };
  configureCloudinary();

  const cfg = cloudinary.config();
  const baseUrl = (cfg.upload_prefix || 'https://api.cloudinary.com').replace(/\/+$/, '');
  const url = `${baseUrl}/v1_1/${cfg.cloud_name}/image/upload`;

  const params = {
    folder,
    timestamp: Math.floor(Date.now() / 1000),
    transformation: 'c_limit,h_1200,q_auto,w_1200',
  };
  const signature = cloudinary.utils.api_sign_request(params, cfg.api_secret);

  const form = new FormData();
  Object.entries({ ...params, api_key: cfg.api_key, signature }).forEach(([k, v]) =>
    form.append(k, String(v))
  );
  form.append('file', TINY_PNG_DATA_URI);

  try {
    const res = await fetch(url, { method: 'POST', body: form });
    const body = await res.text();
    const header = (name) => res.headers.get(name) || undefined;

    const result = {
      requestUrl: url,
      httpStatus: res.status,
      cldError: header('x-cld-error'),
      cldRequestId: header('x-request-id') || header('x-cld-request-id'),
      server: header('server'),
      via: header('via'),
      contentType: header('content-type'),
      body: redact(body).slice(0, 1500),
    };

    // If the probe unexpectedly succeeded, remove the 1x1 test asset again.
    if (res.ok) {
      try {
        const parsed = JSON.parse(body);
        if (parsed.public_id) await cloudinary.uploader.destroy(parsed.public_id, { invalidate: true });
        result.note =
          'Probe upload SUCCEEDED with the same credentials/options (test asset deleted). ' +
          'The 403 is therefore specific to the real file or request, not the account/credentials.';
      } catch {
        /* ignore cleanup problems */
      }
    }
    return result;
  } catch (error) {
    return { requestUrl: url, networkError: redact(error.cause?.message || error.message) };
  }
};

let lastProbe = { at: 0, promise: null };
const probeOncePerMinute = () => {
  if (lastProbe.promise && Date.now() - lastProbe.at < 60_000) return lastProbe.promise;
  lastProbe = { at: Date.now(), promise: probeCloudinaryUpload() };
  return lastProbe.promise;
};

const buildUploadError = async (error) => {
  const summary = {
    message: redact(error?.message),
    name: error?.name,
    http_code: error?.http_code,
    code: error?.code,
    syscall: error?.syscall,
  };
  console.error('[Cloudinary] upload failed:', JSON.stringify(summary));

  let detail = '';
  if (error?.http_code === 403 || isDebugEnabled()) {
    const probe = await probeOncePerMinute();
    console.error('[Cloudinary] credentials in use:', JSON.stringify(describeCredentials()));
    console.error('[Cloudinary] raw response from Cloudinary:', JSON.stringify(probe, null, 2));
    const bodyHint = probe?.body ? probe.body.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160) : '';
    const via = probe?.server ? ` (served by: ${probe.server})` : '';
    const reason = probe?.cldError || probe?.networkError || probe?.note || (bodyHint ? bodyHint + via : '');
    if (reason) detail = ` [HTTP ${probe.httpStatus ?? error?.http_code ?? '?'}: ${reason}]`;
  }

  return new ApiError(
    502,
    `Cloudinary upload failed: ${error?.message}${shouldIncludeDetailInResponse() ? detail : ''}`
  );
};
// ---------------------------------------------------------------------------

export const uploadBufferToCloudinary = (buffer, folder = PRODUCT_IMAGE_FOLDER) => {
  if (!isCloudinaryConfigured()) {
    throw new ApiError(
      503,
      'Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env, or provide an image URL.'
    );
  }

  configureCloudinary();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [{ width: 1200, height: 1200, crop: 'limit', quality: 'auto' }],
      },
      async (error, result) => {
        if (error) {
          return reject(await buildUploadError(error));
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(buffer);
  });
};

export const deleteFromCloudinary = async (publicId) => {
  if (!publicId || !isCloudinaryConfigured()) return false;

  try {
    configureCloudinary();
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
    return true;
  } catch (error) {
    console.error(`Cloudinary cleanup warning (${publicId}):`, error.message);
    return false;
  }
};

/**
 * Deletes several Cloudinary assets. Never throws: failures are logged by
 * deleteFromCloudinary and the remaining assets are still attempted.
 */
export const deleteManyFromCloudinary = async (publicIds = []) => {
  const unique = [...new Set((publicIds || []).filter(Boolean))];
  if (unique.length === 0) return [];
  return Promise.all(unique.map((publicId) => deleteFromCloudinary(publicId)));
};

/**
 * Uploads several multer memory files to Cloudinary.
 * All-or-nothing: if any upload fails, the ones that already succeeded are
 * deleted again so no orphaned assets are left behind.
 */
export const uploadManyToCloudinary = async (files = [], folder = PRODUCT_IMAGE_FOLDER) => {
  if (!files.length) return [];

  const settled = await Promise.allSettled(
    files.map((file) => uploadBufferToCloudinary(file.buffer, folder))
  );

  const failure = settled.find((r) => r.status === 'rejected');
  if (failure) {
    const succeeded = settled.filter((r) => r.status === 'fulfilled').map((r) => r.value.publicId);
    await deleteManyFromCloudinary(succeeded);
    throw failure.reason;
  }

  return settled.map((r) => r.value);
};
