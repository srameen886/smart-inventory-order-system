import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Category } from '../src/models/Category.js';
import { Product } from '../src/models/Product.js';
import { Order, ORDER_STATUSES } from '../src/models/Order.js';
import { Cart } from '../src/models/Cart.js';
import { InventoryLog } from '../src/models/InventoryLog.js';
import { signAuthToken } from '../src/services/tokenService.js';
import { resetMailTransporter } from '../src/config/mail.js';
import {
  verifyEmailTemplate,
  verificationSuccessTemplate,
  resetPasswordTemplate,
  passwordChangedTemplate,
  orderConfirmationTemplate,
  orderStatusUpdateTemplate,
  lowStockAlertTemplate,
} from '../src/services/emailTemplates.js';
import { deductStockForOrderItems } from '../src/services/inventoryService.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_unit_tests_12345';
process.env.CLIENT_URL = 'http://localhost:5173';

const startTestServer = async () => {
  const app = createApp();
  return new Promise((resolve) => {
    const server = app.listen(0, () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
};

test('API health endpoint and 404 handler respond correctly', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.success, true);

    const notFoundRes = await fetch(`${baseUrl}/api/non-existent-route`);
    assert.equal(notFoundRes.status, 404);
    const notFoundJson = await notFoundRes.json();
    assert.equal(notFoundJson.success, false);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('Auth: register, verify-email, login (customer & admin), forgot-password, and reset-password flows', async () => {
  const { server, baseUrl } = await startTestServer();
  const origFindOne = User.findOne;
  const origSave = User.prototype.save;

  try {
    const rawVerifyToken = 'a'.repeat(64);
    const hashedVerifyToken = crypto.createHash('sha256').update(rawVerifyToken).digest('hex');

    const mockCustomer = new User({
      _id: new mongoose.Types.ObjectId(),
      name: 'Ayesha Khan',
      email: 'customer@test.com',
      password: 'Password123!',
      role: 'customer',
      isVerified: false,
      isActive: true,
      verificationToken: hashedVerifyToken,
      verificationTokenExpires: new Date(Date.now() + 60_000),
    });
    mockCustomer.comparePassword = async (pw) => pw === 'Customer@123456';

    const mockAdmin = new User({
      _id: new mongoose.Types.ObjectId(),
      name: 'Admin User',
      email: 'admin@test.com',
      password: 'hashed_admin_password',
      role: 'admin',
      isVerified: true,
      isActive: true,
    });
    mockAdmin.comparePassword = async (pw) => pw === 'Admin@123456';

    User.prototype.save = async function () {
      return this;
    };

    // 1. Verify Email
    User.findOne = async (query) => {
      if (query.verificationToken === hashedVerifyToken) return mockCustomer;
      if (query.email === 'customer@test.com') return mockCustomer;
      if (query.email === 'admin@test.com') return mockAdmin;
      if (query.resetPasswordToken) return mockCustomer;
      return null;
    };

    const verifyRes = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: rawVerifyToken }),
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(mockCustomer.isVerified, true);

    // 2. Customer Login (select('+password') chainable)
    User.findOne = (query) => ({
      select: async () => (query.email === 'customer@test.com' ? mockCustomer : mockAdmin),
    });

    const custLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'customer@test.com', password: 'Customer@123456' }),
    });
    assert.equal(custLogin.status, 200);
    const custData = await custLogin.json();
    assert.equal(custData.data.user.role, 'customer');
    assert.ok(custData.data.token);

    // 3. Admin Login
    const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@test.com', password: 'Admin@123456' }),
    });
    assert.equal(adminLogin.status, 200);
    const adminData = await adminLogin.json();
    assert.equal(adminData.data.user.role, 'admin');
    assert.ok(adminData.data.token);

    // 4. Forgot & Reset Password
    User.findOne = async (query) => {
      if (query.email === 'customer@test.com') return mockCustomer;
      if (query.resetPasswordToken) return mockCustomer;
      return null;
    };

    const forgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'customer@test.com' }),
    });
    assert.equal(forgotRes.status, 200);

    const resetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'valid_reset_token', password: 'NewPassword123!' }),
    });
    assert.equal(resetRes.status, 200);
    assert.equal(mockCustomer.resetPasswordToken, undefined);
  } finally {
    User.findOne = origFindOne;
    User.prototype.save = origSave;
    resetMailTransporter();
    await new Promise((r) => server.close(r));
  }
});

test('Protected and admin routes enforce authentication and roles', async () => {
  const { server, baseUrl } = await startTestServer();
  const originalFindById = User.findById;

  try {
    const unauthRes = await fetch(`${baseUrl}/api/users/profile`);
    assert.equal(unauthRes.status, 401);

    const customerId = new mongoose.Types.ObjectId();
    User.findById = async () => ({
      _id: customerId,
      name: 'Customer User',
      email: 'cust@test.com',
      role: 'customer',
      isActive: true,
      isVerified: true,
    });
    const customerToken = signAuthToken({ _id: customerId, role: 'customer' });

    const forbiddenRes = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(forbiddenRes.status, 403);
  } finally {
    User.findById = originalFindById;
    await new Promise((r) => server.close(r));
  }
});

test('Multer + Cloudinary product image upload, replacement, and deletion', async () => {
  const { server, baseUrl } = await startTestServer();
  const origUserFindById = User.findById;
  const origCatFindById = Category.findById;
  const origProdCreate = Product.create;
  const origProdFindById = Product.findById;
  const origInvCreate = InventoryLog.create;
  const origCartUpdateMany = Cart.updateMany;
  const origUploadStream = cloudinary.uploader.upload_stream;
  const origDestroy = cloudinary.uploader.destroy;

  const prevCloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const prevApiKey = process.env.CLOUDINARY_API_KEY;
  const prevApiSecret = process.env.CLOUDINARY_API_SECRET;

  try {
    process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
    process.env.CLOUDINARY_API_KEY = 'demo-key';
    process.env.CLOUDINARY_API_SECRET = 'demo-secret';

    const adminId = new mongoose.Types.ObjectId();
    const catId = new mongoose.Types.ObjectId();
    const prodId = new mongoose.Types.ObjectId();

    User.findById = async () => ({
      _id: adminId,
      name: 'Admin User',
      email: 'admin@test.com',
      role: 'admin',
      isActive: true,
      isVerified: true,
    });
    const adminToken = signAuthToken({ _id: adminId, role: 'admin' });

    // Stub Cloudinary upload_stream & destroy
    const destroyedPublicIds = [];
    cloudinary.uploader.upload_stream = (options, callback) => ({
      end: () => {
        callback(null, {
          secure_url: 'https://res.cloudinary.com/demo-cloud/image/upload/v1/prod-img.png',
          public_id: 'smart-inventory/products/prod-img',
        });
      },
    });
    cloudinary.uploader.destroy = async (publicId) => {
      destroyedPublicIds.push(publicId);
      return { result: 'ok' };
    };

    // 1. Reject non-image file via Multer fileFilter
    const badForm = new FormData();
    badForm.append('image', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
    const badUploadRes = await fetch(`${baseUrl}/api/products/upload-image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: badForm,
    });
    assert.equal(badUploadRes.status, 400);

    // 2. Create product via multipart/form-data with PNG image upload
    Category.findById = async () => ({ _id: catId, name: 'Electronics' });
    InventoryLog.create = async () => ({});

    let createdDoc = null;
    Product.create = async (payload) => {
      createdDoc = {
        _id: prodId,
        ...payload,
      };
      return createdDoc;
    };
    Product.findById = () => ({
      ...createdDoc,
      populate: async () => createdDoc,
      deleteOne: async () => ({}),
    });

    const createForm = new FormData();
    createForm.append('name', 'USB-C Hub');
    createForm.append('description', '7-in-1 aluminum USB-C hub');
    createForm.append('category', catId.toString());
    createForm.append('price', '49.99');
    createForm.append('stock', '15');
    createForm.append('image', new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }), 'hub.png');

    const createRes = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: createForm,
    });
    assert.equal(createRes.status, 201);
    const createJson = await createRes.json();
    assert.equal(
      createJson.data.product.images[0].url,
      'https://res.cloudinary.com/demo-cloud/image/upload/v1/prod-img.png'
    );
    assert.equal(
      createJson.data.product.images[0].publicId,
      'smart-inventory/products/prod-img'
    );
    assert.ok(createJson.data.product.sku.startsWith('PRD-'));

    // 3. Delete product cleans up Cloudinary asset & carts
    Cart.updateMany = async () => ({});
    Product.findById = async () => ({
      _id: prodId,
      images: [{ url: 'https://res.cloudinary.com/...', publicId: 'smart-inventory/products/prod-img' }],
      deleteOne: async () => ({}),
    });

    const delRes = await fetch(`${baseUrl}/api/products/${prodId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delRes.status, 200);
    assert.deepEqual(destroyedPublicIds, ['smart-inventory/products/prod-img']);
  } finally {
    User.findById = origUserFindById;
    Category.findById = origCatFindById;
    Product.create = origProdCreate;
    Product.findById = origProdFindById;
    InventoryLog.create = origInvCreate;
    Cart.updateMany = origCartUpdateMany;
    cloudinary.uploader.upload_stream = origUploadStream;
    cloudinary.uploader.destroy = origDestroy;
    if (prevCloudName === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
    else process.env.CLOUDINARY_CLOUD_NAME = prevCloudName;
    if (prevApiKey === undefined) delete process.env.CLOUDINARY_API_KEY;
    else process.env.CLOUDINARY_API_KEY = prevApiKey;
    if (prevApiSecret === undefined) delete process.env.CLOUDINARY_API_SECRET;
    else process.env.CLOUDINARY_API_SECRET = prevApiSecret;
    await new Promise((r) => server.close(r));
  }
});

test('Order placement and customer cancellation work atomically', async () => {
  const { server, baseUrl } = await startTestServer();
  const origUserFindById = User.findById;
  const origProdFind = Product.find;
  const origProdFindOneAndUpdate = Product.findOneAndUpdate;
  const origProdFindByIdAndUpdate = Product.findByIdAndUpdate;
  const origOrderCreate = Order.create;
  const origOrderFindById = Order.findById;
  const origInvInsertMany = InventoryLog.insertMany;
  const origInvCreate = InventoryLog.create;
  const origCartFindOneAndUpdate = Cart.findOneAndUpdate;

  try {
    const customerId = new mongoose.Types.ObjectId();
    const productId = new mongoose.Types.ObjectId();
    const orderId = new mongoose.Types.ObjectId();

    User.findById = async () => ({
      _id: customerId,
      name: 'Ayesha Khan',
      email: 'cust@test.com',
      phone: '+92-300-1111111',
      role: 'customer',
      isActive: true,
      isVerified: true,
    });
    const token = signAuthToken({ _id: customerId, role: 'customer' });

    Product.find = async () => [
      {
        _id: productId,
        name: 'Mechanical Keyboard',
        sku: 'KB-101',
        effectivePrice: 120,
        images: [{ url: 'https://example.com/kb.jpg' }],
        isActive: true,
      },
    ];
    Product.findOneAndUpdate = async () => ({
      _id: productId,
      name: 'Mechanical Keyboard',
      sku: 'KB-101',
      stock: 9,
      lowStockThreshold: 5,
    });
    InventoryLog.insertMany = async () => [];
    Cart.findOneAndUpdate = async () => null;

    let savedOrder = null;
    Order.create = async (payload) => {
      savedOrder = {
        _id: orderId,
        ...payload,
        save: async function () {
          return this;
        },
      };
      return savedOrder;
    };

    const placeRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        items: [{ productId: productId.toString(), quantity: 1 }],
        shippingAddress: {
          fullName: 'Ayesha Khan',
          phone: '03001111111',
          street: 'Street 7',
          city: 'Lahore',
          postalCode: '54660',
          country: 'Pakistan',
        },
        paymentMethod: 'COD',
      }),
    });

    assert.equal(placeRes.status, 201);
    const placeJson = await placeRes.json();
    assert.equal(placeJson.data.order.totalAmount, 120); // >=100 free shipping
    assert.equal(placeJson.data.order.orderStatus, 'Pending');

    // Cancel Order restores stock
    let restoredQty = 0;
    Order.findById = async () => savedOrder;
    Product.findByIdAndUpdate = async (id, update) => {
      restoredQty += update.$inc.stock;
      return { _id: productId, name: 'Mechanical Keyboard', sku: 'KB-101', stock: 10 };
    };
    InventoryLog.create = async () => ({});

    const cancelRes = await fetch(`${baseUrl}/api/orders/${orderId}/cancel`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ note: 'Changed my mind' }),
    });
    assert.equal(cancelRes.status, 200);
    const cancelJson = await cancelRes.json();
    assert.equal(cancelJson.data.order.orderStatus, 'Cancelled');
    assert.equal(restoredQty, 1);
  } finally {
    User.findById = origUserFindById;
    Product.find = origProdFind;
    Product.findOneAndUpdate = origProdFindOneAndUpdate;
    Product.findByIdAndUpdate = origProdFindByIdAndUpdate;
    Order.create = origOrderCreate;
    Order.findById = origOrderFindById;
    InventoryLog.insertMany = origInvInsertMany;
    InventoryLog.create = origInvCreate;
    Cart.findOneAndUpdate = origCartFindOneAndUpdate;
    await new Promise((r) => server.close(r));
  }
});

test('Customer can update name and contact details via PUT /api/users/profile', async () => {
  const { server, baseUrl } = await startTestServer();
  const originalFindById = User.findById;

  try {
    const userId = new mongoose.Types.ObjectId();
    const mockUserDoc = {
      _id: userId,
      name: 'Old Name',
      email: 'cust@test.com',
      phone: '000',
      role: 'customer',
      isActive: true,
      isVerified: true,
      save: async function () {
        return this;
      },
    };

    User.findById = async () => mockUserDoc;
    const token = signAuthToken({ _id: userId, role: 'customer' });

    const res = await fetch(`${baseUrl}/api/users/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name: 'Ayesha Khan', phone: '+92-300-9998877' }),
    });

    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.data.user.name, 'Ayesha Khan');
    assert.equal(json.data.user.phone, '+92-300-9998877');
  } finally {
    User.findById = originalFindById;
    await new Promise((r) => server.close(r));
  }
});

test('Admin dashboard returns all required KPIs and sales statistics', async () => {
  const { server, baseUrl } = await startTestServer();
  const origUserFindById = User.findById;
  const origUserCount = User.countDocuments;
  const origProdCount = Product.countDocuments;
  const origProdFind = Product.find;
  const origOrderCount = Order.countDocuments;
  const origOrderAgg = Order.aggregate;
  const origOrderFind = Order.find;

  try {
    const adminId = new mongoose.Types.ObjectId();
    User.findById = async () => ({
      _id: adminId,
      name: 'Admin',
      email: 'admin@test.com',
      role: 'admin',
      isActive: true,
      isVerified: true,
    });

    User.countDocuments = async (q) => (q?.role === 'customer' ? 10 : 11);
    Product.countDocuments = async (q) => {
      if (q?.isActive === true) return 14;
      if (q?.stock) return 2;
      if (q?.$expr) return 3;
      return 16;
    };
    Order.countDocuments = async (q) => {
      if (!q) return 20;
      const map = { Pending: 4, Processing: 3, Shipped: 2, Delivered: 9, Cancelled: 2 };
      return map[q.orderStatus] ?? 0;
    };
    let aggCalls = 0;
    Order.aggregate = async () => {
      aggCalls += 1;
      if (aggCalls === 1) {
        return [{ totalRevenue: 2500, completedRevenue: 1800, nonCancelledCount: 18 }];
      }
      return [{ _id: '2026-12-14', sales: 500, orders: 3 }];
    };
    Order.find = () => ({
      populate: () => ({ sort: () => ({ limit: async () => [] }) }),
    });
    Product.find = () => ({
      populate: () => ({ sort: () => ({ limit: async () => [] }) }),
    });

    const token = signAuthToken({ _id: adminId, role: 'admin' });
    const res = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    assert.equal(res.status, 200);
    const { data } = await res.json();
    assert.equal(data.kpis.totalRegisteredUsers, 11);
    assert.equal(data.kpis.availableProducts, 14);
    assert.equal(data.kpis.totalOrders, 20);
    assert.equal(data.kpis.pendingOrders, 4);
    assert.equal(data.kpis.completedOrders, 9);
    assert.equal(data.kpis.cancelledOrders, 2);
    assert.equal(data.sales.totalRevenue, 2500);
  } finally {
    User.findById = origUserFindById;
    User.countDocuments = origUserCount;
    Product.countDocuments = origProdCount;
    Product.find = origProdFind;
    Order.countDocuments = origOrderCount;
    Order.aggregate = origOrderAgg;
    Order.find = origOrderFind;
    await new Promise((r) => server.close(r));
  }
});

test('Admin can view individual customer details and delete a customer cleanly', async () => {
  const { server, baseUrl } = await startTestServer();
  const origUserFindById = User.findById;
  const origOrderFind = Order.find;
  const origOrderUpdateMany = Order.updateMany;
  const origCartDeleteOne = Cart.deleteOne;

  try {
    const adminId = new mongoose.Types.ObjectId();
    const customerId = new mongoose.Types.ObjectId();
    let deletedCalled = false;
    let cartDeleted = false;
    let ordersDetached = false;

    const customerDoc = {
      _id: customerId,
      name: 'Target Customer',
      email: 'target@test.com',
      role: 'customer',
      isActive: true,
      isVerified: true,
      addresses: [],
      deleteOne: async () => {
        deletedCalled = true;
      },
    };

    User.findById = (id) => {
      const targetId = id.toString();
      if (targetId === adminId.toString()) {
        return {
          _id: adminId,
          name: 'Admin',
          email: 'admin@test.com',
          role: 'admin',
          isActive: true,
          isVerified: true,
        };
      }
      if (targetId === customerId.toString()) {
        return {
          ...customerDoc,
          lean: async () => customerDoc,
        };
      }
      return null;
    };

    Order.find = () => ({
      sort: async () => [
        { orderStatus: 'Delivered', totalAmount: 120 },
        { orderStatus: 'Cancelled', totalAmount: 50 },
      ],
    });
    Cart.deleteOne = async () => {
      cartDeleted = true;
    };
    Order.updateMany = async () => {
      ordersDetached = true;
    };

    const token = signAuthToken({ _id: adminId, role: 'admin' });

    const detailRes = await fetch(`${baseUrl}/api/admin/users/${customerId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(detailRes.status, 200);
    const detailJson = await detailRes.json();
    assert.equal(detailJson.data.user.email, 'target@test.com');
    assert.equal(detailJson.data.stats.totalOrders, 2);
    assert.equal(detailJson.data.stats.completedOrders, 1);
    assert.equal(detailJson.data.stats.totalSpent, 120);

    const deleteRes = await fetch(`${baseUrl}/api/admin/users/${customerId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(deleteRes.status, 200);
    assert.equal(deletedCalled, true);
    assert.equal(cartDeleted, true);
    assert.equal(ordersDetached, true);
  } finally {
    User.findById = origUserFindById;
    Order.find = origOrderFind;
    Order.updateMany = origOrderUpdateMany;
    Cart.deleteOne = origCartDeleteOne;
    await new Promise((r) => server.close(r));
  }
});

test('Order statuses match exact assignment specification', () => {
  assert.deepEqual(ORDER_STATUSES, [
    'Pending',
    'Processing',
    'Shipped',
    'Delivered',
    'Cancelled',
  ]);
});

test('User, Category, and Product model helpers & virtuals behave accurately', async () => {
  const user = new User({
    name: 'Test User',
    email: 'TEST@Example.com',
    password: 'Password123!',
  });
  assert.equal(user.email, 'test@example.com');

  const verifyToken = user.createVerificationToken();
  assert.equal(typeof verifyToken, 'string');
  assert.equal(verifyToken.length, 64);
  assert.ok(user.verificationToken);
  assert.ok(user.verificationTokenExpires > new Date());

  const resetToken = user.createPasswordResetToken();
  assert.equal(typeof resetToken, 'string');
  assert.equal(resetToken.length, 64);
  assert.ok(user.resetPasswordToken);

  const cat = new Category({ name: 'Smart Electronics & Gear' });
  await cat.validate();
  assert.equal(cat.slug, 'smart-electronics-gear');

  const product = new Product({
    name: 'Wireless Mouse',
    sku: 'elec-ms-01',
    description: 'Ergonomic mouse',
    category: new mongoose.Types.ObjectId(),
    price: 50,
    discountPrice: 39.99,
    stock: 4,
    lowStockThreshold: 5,
  });
  assert.equal(product.effectivePrice, 39.99);
  assert.equal(product.stockStatus, 'LOW_STOCK');

  product.stock = 0;
  assert.equal(product.stockStatus, 'OUT_OF_STOCK');

  product.stock = 20;
  assert.equal(product.stockStatus, 'IN_STOCK');
});

test('All SMTP email templates render required content', () => {
  const t1 = verifyEmailTemplate({ name: 'Ali', verifyUrl: 'https://app.test/verify?t=1' });
  assert.match(t1.html, /Verify Email Address/);

  const t2 = verificationSuccessTemplate({ name: 'Ali', loginUrl: 'https://app.test/login' });
  assert.match(t2.subject, /Verified/i);
  assert.match(t2.html, /Go to Login/);

  const t3 = resetPasswordTemplate({ name: 'Ali', resetUrl: 'https://app.test/reset?t=2' });
  assert.match(t3.html, /Reset Password/);

  const t4 = passwordChangedTemplate({ name: 'Ali', loginUrl: 'https://app.test/login' });
  assert.match(t4.subject, /Password Was Changed/i);
  assert.match(t4.html, /changed/i);

  const t5 = orderConfirmationTemplate({
    name: 'Ali',
    order: {
      orderNumber: 'ORD-1001',
      orderStatus: 'Pending',
      totalAmount: 99.5,
      items: [{ name: 'Mouse', sku: 'M-1', quantity: 2, subtotal: 99.5 }],
      shippingAddress: { fullName: 'Ali', street: 'St 1', city: 'Lahore', country: 'Pakistan' },
    },
  });
  assert.match(t5.subject, /ORD-1001/);

  const t6 = orderStatusUpdateTemplate({
    name: 'Ali',
    order: { orderNumber: 'ORD-1001', orderStatus: 'Shipped', totalAmount: 99.5 },
    note: 'Courier dispatched',
  });
  assert.match(t6.html, /Shipped/);
  assert.match(t6.html, /Courier dispatched/);

  const t7 = lowStockAlertTemplate({
    products: [{ name: 'Monitor', sku: 'MON-1', stock: 2, lowStockThreshold: 5 }],
  });
  assert.match(t7.html, /Monitor/);
});

test('deductStockForOrderItems rolls back deducted items if a subsequent item lacks stock', async () => {
  const originalFindOneAndUpdate = Product.findOneAndUpdate;
  const originalFindById = Product.findById;
  const originalFindByIdAndUpdate = Product.findByIdAndUpdate;

  const p1Id = new mongoose.Types.ObjectId();
  const p2Id = new mongoose.Types.ObjectId();
  const rollbackCalls = [];

  try {
    let callCount = 0;
    Product.findOneAndUpdate = async (filter) => {
      callCount += 1;
      if (callCount === 1 && filter._id.toString() === p1Id.toString()) {
        return {
          _id: p1Id,
          name: 'Keyboard',
          sku: 'KB-1',
          stock: 8,
          lowStockThreshold: 5,
        };
      }
      return null;
    };

    Product.findById = async () => ({
      _id: p2Id,
      name: 'Monitor',
      isActive: true,
      stock: 1,
    });

    Product.findByIdAndUpdate = async (id, update) => {
      rollbackCalls.push({ id: id.toString(), update });
      return {};
    };

    await assert.rejects(
      () =>
        deductStockForOrderItems(
          [
            { product: p1Id, quantity: 2 },
            { product: p2Id, quantity: 5 },
          ],
          { _id: new mongoose.Types.ObjectId(), name: 'Tester' }
        ),
      /Insufficient stock for "Monitor"/
    );

    assert.equal(rollbackCalls.length, 1);
    assert.equal(rollbackCalls[0].id, p1Id.toString());
    assert.deepEqual(rollbackCalls[0].update, { $inc: { stock: 2 } });
  } finally {
    Product.findOneAndUpdate = originalFindOneAndUpdate;
    Product.findById = originalFindById;
    Product.findByIdAndUpdate = originalFindByIdAndUpdate;
  }
});

// ---------------------------------------------------------------------------
// Cloudinary multi-image product management
// ---------------------------------------------------------------------------
const PNG_BYTES = new Uint8Array([137, 80, 78, 71]);

const setupImageTestEnvironment = async () => {
  const { server, baseUrl } = await startTestServer();

  const originals = {
    userFindById: User.findById,
    catFindById: Category.findById,
    prodCreate: Product.create,
    prodFindById: Product.findById,
    invCreate: InventoryLog.create,
    cartUpdateMany: Cart.updateMany,
    uploadStream: cloudinary.uploader.upload_stream,
    destroy: cloudinary.uploader.destroy,
    env: {
      CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
      CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
      CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
    },
  };

  process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
  process.env.CLOUDINARY_API_KEY = 'demo-key';
  process.env.CLOUDINARY_API_SECRET = 'demo-secret';

  const adminId = new mongoose.Types.ObjectId();
  const customerId = new mongoose.Types.ObjectId();
  User.findById = async (id) =>
    String(id) === String(adminId)
      ? { _id: adminId, name: 'Admin', email: 'a@test.com', role: 'admin', isActive: true, isVerified: true }
      : { _id: customerId, name: 'Cust', email: 'c@test.com', role: 'customer', isActive: true, isVerified: true };

  const state = { uploaded: [], destroyed: [], failUploadAt: null };
  let counter = 0;
  cloudinary.uploader.upload_stream = (options, callback) => ({
    end: () => {
      counter += 1;
      if (state.failUploadAt === counter) {
        return callback(new Error('simulated cloudinary outage'));
      }
      const publicId = `smart-inventory/products/img-${counter}`;
      state.uploaded.push(publicId);
      callback(null, {
        secure_url: `https://res.cloudinary.com/demo-cloud/image/upload/v1/${publicId}.png`,
        public_id: publicId,
      });
    },
  });
  cloudinary.uploader.destroy = async (publicId) => {
    state.destroyed.push(publicId);
    return { result: 'ok' };
  };

  const catId = new mongoose.Types.ObjectId();
  Category.findById = async () => ({ _id: catId, name: 'Electronics' });
  InventoryLog.create = async () => ({});
  Cart.updateMany = async () => ({});

  const makeQuery = (doc) => {
    const q = Promise.resolve(doc);
    q.populate = async () => doc;
    return q;
  };

  const restore = async () => {
    User.findById = originals.userFindById;
    Category.findById = originals.catFindById;
    Product.create = originals.prodCreate;
    Product.findById = originals.prodFindById;
    InventoryLog.create = originals.invCreate;
    Cart.updateMany = originals.cartUpdateMany;
    cloudinary.uploader.upload_stream = originals.uploadStream;
    cloudinary.uploader.destroy = originals.destroy;
    for (const [key, value] of Object.entries(originals.env)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await new Promise((r) => server.close(r));
  };

  return {
    baseUrl,
    state,
    catId,
    makeQuery,
    restore,
    adminToken: signAuthToken({ _id: adminId, role: 'admin' }),
    customerToken: signAuthToken({ _id: customerId, role: 'customer' }),
  };
};

const buildProductForm = (catId, extra = {}) => {
  const form = new FormData();
  form.append('name', 'USB-C Hub');
  form.append('description', '7-in-1 aluminum USB-C hub');
  form.append('category', catId.toString());
  form.append('price', '49.99');
  form.append('stock', '15');
  for (const [k, v] of Object.entries(extra)) form.append(k, v);
  return form;
};

const png = (name) => [new Blob([PNG_BYTES], { type: 'image/png' }), name];

test('Product create: uploads multiple images to Cloudinary and stores url + publicId for each', async () => {
  const env = await setupImageTestEnvironment();
  try {
    let created = null;
    Product.create = async (payload) => {
      created = { _id: new mongoose.Types.ObjectId(), ...payload };
      return created;
    };
    Product.findById = () => env.makeQuery(created);

    const form = buildProductForm(env.catId);
    form.append('existingImages', JSON.stringify([{ url: 'https://example.com/external.jpg', publicId: '' }]));
    form.append('images', ...png('a.png'));
    form.append('images', ...png('b.png'));

    const res = await fetch(`${env.baseUrl}/api/products`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.adminToken}` },
      body: form,
    });
    assert.equal(res.status, 201);
    const json = await res.json();
    const images = json.data.product.images;
    assert.equal(images.length, 3);
    assert.equal(images[0].url, 'https://example.com/external.jpg');
    assert.equal(images[0].publicId, '');
    assert.ok(images[1].url.startsWith('https://res.cloudinary.com/demo-cloud/'));
    assert.ok(images[1].publicId.startsWith('smart-inventory/products/'));
    assert.notEqual(images[1].publicId, images[2].publicId);
    assert.deepEqual(env.state.destroyed, []);
  } finally {
    await env.restore();
  }
});

test('Product create: rejects more than 5 images and uploads nothing', async () => {
  const env = await setupImageTestEnvironment();
  try {
    const form = buildProductForm(env.catId);
    for (let i = 0; i < 6; i += 1) form.append('images', ...png(`p${i}.png`));

    const res = await fetch(`${env.baseUrl}/api/products`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.adminToken}` },
      body: form,
    });
    assert.equal(res.status, 400);
    assert.equal(env.state.uploaded.length, 0);
  } finally {
    await env.restore();
  }
});

test('Product create: rolls back uploaded Cloudinary images when saving the product fails', async () => {
  const env = await setupImageTestEnvironment();
  try {
    Product.create = async () => {
      const err = new Error('duplicate key');
      err.code = 11000;
      err.keyValue = { sku: 'DUP-1' };
      throw err;
    };

    const form = buildProductForm(env.catId, { sku: 'DUP-1' });
    form.append('images', ...png('a.png'));
    form.append('images', ...png('b.png'));

    const res = await fetch(`${env.baseUrl}/api/products`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.adminToken}` },
      body: form,
    });
    assert.equal(res.status, 409);
    assert.equal(env.state.uploaded.length, 2);
    assert.deepEqual([...env.state.destroyed].sort(), [...env.state.uploaded].sort());
  } finally {
    await env.restore();
  }
});

test('Product create: if one Cloudinary upload fails, already-uploaded images are removed and a 502 is returned', async () => {
  const env = await setupImageTestEnvironment();
  try {
    env.state.failUploadAt = 2;
    let createCalled = false;
    Product.create = async () => {
      createCalled = true;
      return {};
    };

    const form = buildProductForm(env.catId);
    form.append('images', ...png('a.png'));
    form.append('images', ...png('b.png'));

    const res = await fetch(`${env.baseUrl}/api/products`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.adminToken}` },
      body: form,
    });
    assert.equal(res.status, 502);
    const json = await res.json();
    assert.match(json.message, /Cloudinary upload failed/);
    assert.equal(createCalled, false);
    assert.deepEqual(env.state.destroyed, env.state.uploaded);
  } finally {
    await env.restore();
  }
});

test('Product create: returns a clear 503 when Cloudinary credentials are missing', async () => {
  const env = await setupImageTestEnvironment();
  try {
    delete process.env.CLOUDINARY_API_SECRET;
    const form = buildProductForm(env.catId);
    form.append('images', ...png('a.png'));

    const res = await fetch(`${env.baseUrl}/api/products`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.adminToken}` },
      body: form,
    });
    assert.equal(res.status, 503);
    const json = await res.json();
    assert.match(json.message, /CLOUDINARY_API_SECRET/);
  } finally {
    await env.restore();
  }
});

test('Product image endpoints require JWT authentication and the admin role', async () => {
  const env = await setupImageTestEnvironment();
  try {
    const noToken = await fetch(`${env.baseUrl}/api/products`, {
      method: 'POST',
      body: buildProductForm(env.catId),
    });
    assert.equal(noToken.status, 401);

    const asCustomer = await fetch(`${env.baseUrl}/api/products`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.customerToken}` },
      body: buildProductForm(env.catId),
    });
    assert.equal(asCustomer.status, 403);

    const customerUpload = new FormData();
    customerUpload.append('image', ...png('x.png'));
    const standalone = await fetch(`${env.baseUrl}/api/products/upload-image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.customerToken}` },
      body: customerUpload,
    });
    assert.equal(standalone.status, 403);
    assert.equal(env.state.uploaded.length, 0);
  } finally {
    await env.restore();
  }
});

test('Product update: keeps selected images, adds new ones, deletes removed Cloudinary assets', async () => {
  const env = await setupImageTestEnvironment();
  try {
    const prodId = new mongoose.Types.ObjectId();
    const doc = {
      _id: prodId,
      name: 'USB-C Hub',
      stock: 15,
      images: [
        { url: 'https://res.cloudinary.com/demo-cloud/image/upload/v1/old-1.png', publicId: 'smart-inventory/products/old-1' },
        { url: 'https://res.cloudinary.com/demo-cloud/image/upload/v1/old-2.png', publicId: 'smart-inventory/products/old-2' },
      ],
      save: async function () {
        return this;
      },
    };
    Product.findById = () => env.makeQuery(doc);

    const form = buildProductForm(env.catId);
    form.append(
      'existingImages',
      JSON.stringify([
        { url: doc.images[0].url, publicId: 'smart-inventory/products/old-1' },
        // A publicId that does NOT belong to this product must never be trusted/deleted
        { url: 'https://example.com/foreign.jpg', publicId: 'smart-inventory/products/someone-elses' },
      ])
    );
    form.append('images', ...png('new.png'));

    const res = await fetch(`${env.baseUrl}/api/products/${prodId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${env.adminToken}` },
      body: form,
    });
    assert.equal(res.status, 200);
    const { data } = await res.json();
    const ids = data.product.images.map((i) => i.publicId);

    assert.equal(data.product.images.length, 3);
    assert.equal(ids[0], 'smart-inventory/products/old-1');
    assert.equal(ids[1], ''); // foreign publicId stripped
    assert.equal(ids[2], env.state.uploaded[0]);
    // Only the dropped image (old-2) is deleted from Cloudinary
    assert.deepEqual(env.state.destroyed, ['smart-inventory/products/old-2']);
  } finally {
    await env.restore();
  }
});

test('Product update: legacy single `image` upload still replaces the old image', async () => {
  const env = await setupImageTestEnvironment();
  try {
    const prodId = new mongoose.Types.ObjectId();
    const doc = {
      _id: prodId,
      stock: 15,
      images: [{ url: 'https://res.cloudinary.com/demo-cloud/old.png', publicId: 'smart-inventory/products/old-1' }],
      save: async function () {
        return this;
      },
    };
    Product.findById = () => env.makeQuery(doc);

    const form = buildProductForm(env.catId);
    form.append('image', ...png('replacement.png'));

    const res = await fetch(`${env.baseUrl}/api/products/${prodId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${env.adminToken}` },
      body: form,
    });
    assert.equal(res.status, 200);
    const { data } = await res.json();
    assert.equal(data.product.images.length, 1);
    assert.equal(data.product.images[0].publicId, env.state.uploaded[0]);
    assert.deepEqual(env.state.destroyed, ['smart-inventory/products/old-1']);
  } finally {
    await env.restore();
  }
});

test('Product update: existing products without images and untouched images stay compatible', async () => {
  const env = await setupImageTestEnvironment();
  try {
    const prodId = new mongoose.Types.ObjectId();
    const original = [{ url: 'https://images.unsplash.com/seed.jpg' }]; // legacy seed data (no publicId)
    const doc = {
      _id: prodId,
      stock: 15,
      images: original,
      save: async function () {
        return this;
      },
    };
    Product.findById = () => env.makeQuery(doc);

    // Plain JSON edit with no image fields at all
    const res = await fetch(`${env.baseUrl}/api/products/${prodId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${env.adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'USB-C Hub',
        description: 'desc',
        category: env.catId.toString(),
        price: 10,
        stock: 15,
      }),
    });
    assert.equal(res.status, 200);
    assert.equal(doc.images, original);
    assert.deepEqual(env.state.destroyed, []);
  } finally {
    await env.restore();
  }
});

test('Product update: rolls back newly uploaded images if saving fails and keeps old images', async () => {
  const env = await setupImageTestEnvironment();
  try {
    const prodId = new mongoose.Types.ObjectId();
    const doc = {
      _id: prodId,
      stock: 15,
      images: [{ url: 'https://res.cloudinary.com/demo-cloud/old.png', publicId: 'smart-inventory/products/old-1' }],
      save: async () => {
        const err = new Error('duplicate key');
        err.code = 11000;
        err.keyValue = { sku: 'X' };
        throw err;
      },
    };
    Product.findById = () => env.makeQuery(doc);

    const form = buildProductForm(env.catId);
    form.append('existingImages', JSON.stringify([{ url: doc.images[0].url, publicId: 'smart-inventory/products/old-1' }]));
    form.append('images', ...png('new.png'));

    const res = await fetch(`${env.baseUrl}/api/products/${prodId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${env.adminToken}` },
      body: form,
    });
    assert.equal(res.status, 409);
    assert.deepEqual(env.state.destroyed, env.state.uploaded); // new upload removed
    assert.ok(!env.state.destroyed.includes('smart-inventory/products/old-1')); // old kept
  } finally {
    await env.restore();
  }
});

test('Product delete: removes every Cloudinary image of the product', async () => {
  const env = await setupImageTestEnvironment();
  try {
    const prodId = new mongoose.Types.ObjectId();
    let deleted = false;
    Product.findById = async () => ({
      _id: prodId,
      images: [
        { url: 'https://res.cloudinary.com/x/1.png', publicId: 'smart-inventory/products/one' },
        { url: 'https://res.cloudinary.com/x/2.png', publicId: 'smart-inventory/products/two' },
        { url: 'https://images.unsplash.com/legacy.jpg' }, // external image: nothing to delete
      ],
      deleteOne: async () => {
        deleted = true;
      },
    });

    const res = await fetch(`${env.baseUrl}/api/products/${prodId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${env.adminToken}` },
    });
    assert.equal(res.status, 200);
    assert.equal(deleted, true);
    assert.deepEqual([...env.state.destroyed].sort(), [
      'smart-inventory/products/one',
      'smart-inventory/products/two',
    ]);
  } finally {
    await env.restore();
  }
});

test('Standalone delete-image only accepts assets from the product image folder', async () => {
  const env = await setupImageTestEnvironment();
  try {
    const bad = await fetch(`${env.baseUrl}/api/products/delete-image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ publicId: 'some-other-folder/secret' }),
    });
    assert.equal(bad.status, 400);
    assert.deepEqual(env.state.destroyed, []);

    const good = await fetch(`${env.baseUrl}/api/products/delete-image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ publicId: 'smart-inventory/products/abc' }),
    });
    assert.equal(good.status, 200);
    assert.deepEqual(env.state.destroyed, ['smart-inventory/products/abc']);
  } finally {
    await env.restore();
  }
});
