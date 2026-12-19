import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { InventoryLog } from '../models/InventoryLog.js';

dotenv.config();

const seedData = async () => {
  await connectDB();

  console.log('Seeding demo users, categories, products, and sample orders...');

  // 1. Demo Admin
  let admin = await User.findOne({ email: 'admin@smartinventory.com' });
  if (!admin) {
    admin = await User.create({
      name: 'System Administrator',
      email: 'admin@smartinventory.com',
      password: 'Admin@123456',
      role: 'admin',
      phone: '+92-300-1112233',
      isVerified: true,
      isActive: true,
    });
    console.log('Created Demo Admin: admin@smartinventory.com / Admin@123456');
  }

  // 2. Demo Customer
  let customer = await User.findOne({ email: 'customer@smartinventory.com' });
  if (!customer) {
    customer = await User.create({
      name: 'Ayesha Khan',
      email: 'customer@smartinventory.com',
      password: 'Customer@123456',
      role: 'customer',
      phone: '+92-321-4445566',
      isVerified: true,
      isActive: true,
      addresses: [
        {
          label: 'Home',
          fullName: 'Ayesha Khan',
          phone: '+92-321-4445566',
          street: 'House 42, Street 7, Gulberg III',
          city: 'Lahore',
          state: 'Punjab',
          postalCode: '54660',
          country: 'Pakistan',
          isDefault: true,
        },
      ],
    });
    console.log('Created Demo Customer: customer@smartinventory.com / Customer@123456');
  }

  // 3. Categories
  const categorySpecs = [
    { name: 'Electronics', description: 'Computers, peripherals, and smart electronics' },
    { name: 'Networking', description: 'Routers, switches, and wireless equipment' },
    { name: 'Office Supplies', description: 'Ergonomic gear, stationery, and desk essentials' },
    { name: 'Storage & Power', description: 'SSDs, UPS backups, and power accessories' },
  ];

  const categories = {};
  for (const spec of categorySpecs) {
    let cat = await Category.findOne({ name: spec.name });
    if (!cat) {
      cat = await Category.create(spec);
    }
    categories[spec.name] = cat;
  }

  // 4. Products
  const productCount = await Product.countDocuments();
  let createdProducts = [];
  if (productCount === 0) {
    const sampleProducts = [
      {
        name: 'LogiTech Pro Wireless Mechanical Keyboard',
        sku: 'ELEC-KB-101',
        description: 'Compact 75% wireless mechanical keyboard with hot-swappable tactile switches and dual Bluetooth/USB-C connectivity.',
        category: categories['Electronics']._id,
        brand: 'LogiTech',
        price: 129.99,
        discountPrice: 109.99,
        unit: 'pcs',
        stock: 28,
        lowStockThreshold: 8,
        images: [{ url: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80' }],
      },
      {
        name: 'UltraWide 27" IPS Monitor',
        sku: 'ELEC-MN-204',
        description: '27-inch QHD IPS display with 99% sRGB coverage, anti-glare coating, and height-adjustable ergonomic stand.',
        category: categories['Electronics']._id,
        brand: 'ViewMaster',
        price: 349.0,
        unit: 'pcs',
        stock: 6,
        lowStockThreshold: 10,
        images: [{ url: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=800&q=80' }],
      },
      {
        name: 'AX3000 Dual-Band Wi-Fi 6 Router',
        sku: 'NET-RT-301',
        description: 'High-speed Wi-Fi 6 gigabit router supporting up to 40 simultaneous devices with WPA3 security.',
        category: categories['Networking']._id,
        brand: 'NetCore',
        price: 119.5,
        discountPrice: 99.0,
        unit: 'pcs',
        stock: 19,
        lowStockThreshold: 5,
        images: [{ url: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=800&q=80' }],
      },
      {
        name: '8-Port Gigabit Managed Switch',
        sku: 'NET-SW-308',
        description: 'Fanless metal-chassis 8-port Gigabit Ethernet switch for small offices and lab networks.',
        category: categories['Networking']._id,
        brand: 'NetCore',
        price: 64.0,
        unit: 'pcs',
        stock: 4,
        lowStockThreshold: 6,
        images: [{ url: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80' }],
      },
      {
        name: 'Ergonomic Aluminum Laptop Stand',
        sku: 'OFF-ST-401',
        description: 'Foldable anodized aluminum riser compatible with 11 to 17 inch laptops for improved posture and airflow.',
        category: categories['Office Supplies']._id,
        brand: 'DeskCraft',
        price: 39.99,
        unit: 'pcs',
        stock: 45,
        lowStockThreshold: 10,
        images: [{ url: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=800&q=80' }],
      },
      {
        name: 'Executive Mesh Task Chair',
        sku: 'OFF-CH-415',
        description: 'Breathable lumbar-support office chair with 3D armrests and smooth tilt lock.',
        category: categories['Office Supplies']._id,
        brand: 'DeskCraft',
        price: 215.0,
        unit: 'pcs',
        stock: 0,
        lowStockThreshold: 5,
        images: [{ url: 'https://images.unsplash.com/photo-1580480055273-228ff5388ef8?auto=format&fit=crop&w=800&q=80' }],
      },
      {
        name: '1TB NVMe Portable External SSD',
        sku: 'STR-SSD-501',
        description: 'Pocket-sized USB 3.2 Gen 2 portable SSD delivering up to 1050MB/s read speeds.',
        category: categories['Storage & Power']._id,
        brand: 'VoltData',
        price: 109.0,
        discountPrice: 94.99,
        unit: 'pcs',
        stock: 22,
        lowStockThreshold: 8,
        images: [{ url: 'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=800&q=80' }],
      },
      {
        name: '65W GaN USB-C Fast Charger',
        sku: 'STR-PWR-512',
        description: '3-port GaN laptop and smartphone fast charger with surge and thermal protection.',
        category: categories['Storage & Power']._id,
        brand: 'VoltData',
        price: 44.5,
        unit: 'pcs',
        stock: 35,
        lowStockThreshold: 10,
        images: [{ url: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=800&q=80' }],
      },
    ];

    createdProducts = await Product.insertMany(sampleProducts);

    await InventoryLog.insertMany(
      createdProducts
        .filter((p) => p.stock > 0)
        .map((p) => ({
          product: p._id,
          productSnapshot: { name: p.name, sku: p.sku },
          changeType: 'INITIAL',
          quantityChange: p.stock,
          previousStock: 0,
          newStock: p.stock,
          performedBy: admin._id,
          performedByName: admin.name,
          note: 'Seeded initial inventory',
        }))
    );

    // 5. Sample Orders for realistic dashboard & customer order history
    const orderCount = await Order.countDocuments();
    if (orderCount === 0 && createdProducts.length >= 3) {
      const p1 = createdProducts[0];
      const p2 = createdProducts[4];
      const p3 = createdProducts[6];

      await Order.create([
        {
          orderNumber: 'ORD-20261210-A101',
          user: customer._id,
          customerSnapshot: {
            name: customer.name,
            email: customer.email,
            phone: customer.phone,
          },
          items: [
            {
              product: p1._id,
              name: p1.name,
              sku: p1.sku,
              image: p1.images[0]?.url || '',
              price: p1.effectivePrice,
              quantity: 1,
              subtotal: p1.effectivePrice,
            },
            {
              product: p2._id,
              name: p2.name,
              sku: p2.sku,
              image: p2.images[0]?.url || '',
              price: p2.effectivePrice,
              quantity: 1,
              subtotal: p2.effectivePrice,
            },
          ],
          shippingAddress: customer.addresses[0],
          subtotal: Number((p1.effectivePrice + p2.effectivePrice).toFixed(2)),
          shippingFee: 0,
          taxAmount: 0,
          totalAmount: Number((p1.effectivePrice + p2.effectivePrice).toFixed(2)),
          paymentMethod: 'COD',
          paymentStatus: 'Paid',
          orderStatus: 'Delivered',
          statusHistory: [
            { status: 'Pending', note: 'Order placed by customer', updatedByName: customer.name },
            { status: 'Processing', note: 'Packed at warehouse', updatedByName: admin.name },
            { status: 'Shipped', note: 'Dispatched via courier', updatedByName: admin.name },
            { status: 'Delivered', note: 'Delivered to recipient', updatedByName: admin.name },
          ],
        },
        {
          orderNumber: 'ORD-20261213-B204',
          user: customer._id,
          customerSnapshot: {
            name: customer.name,
            email: customer.email,
            phone: customer.phone,
          },
          items: [
            {
              product: p3._id,
              name: p3.name,
              sku: p3.sku,
              image: p3.images[0]?.url || '',
              price: p3.effectivePrice,
              quantity: 1,
              subtotal: p3.effectivePrice,
            },
          ],
          shippingAddress: customer.addresses[0],
          subtotal: p3.effectivePrice,
          shippingFee: 10,
          taxAmount: 0,
          totalAmount: Number((p3.effectivePrice + 10).toFixed(2)),
          paymentMethod: 'ONLINE_DEMO',
          paymentStatus: 'Paid',
          orderStatus: 'Pending',
          statusHistory: [
            { status: 'Pending', note: 'Order placed by customer', updatedByName: customer.name },
          ],
        },
      ]);
    }
  }

  console.log('Seed completed successfully.');
  await mongoose.connection.close();
};

seedData().catch(async (err) => {
  console.error('Seed error:', err);
  await mongoose.connection.close();
  process.exit(1);
});
