# Smart Inventory & Order Management System (MERN Stack)

A complete full-stack MERN (MongoDB, Express.js, React.js, Node.js) web application for managing products, categories, real-time inventory, customer orders, user accounts, and automated SMTP email notifications.

---

## Core Features

### Admin Panel (`/admin`)
- **Dashboard Analytics**: Displays Total Registered Users, Available Products, Total Orders, Pending Orders, Completed Orders (`Delivered`), Cancelled Orders, Total Sales Revenue, Delivered Revenue, Average Order Value, a 14-day sales bar chart, Low-Stock Alerts, and Recent Orders.
- **Product Management (CRUD)**: Create, view, update, and delete products with **Multer + Cloudinary image upload** (up to 5 images per product, live previews, replace, remove, set main image, delete, plus Image URL fallback), search, category filter, and stock quantity management.
- **Category Management (CRUD)**: Create, view, update, and delete product categories.
- **Smart Inventory Control**: Stock status filtering (`Healthy`, `Low Stock`, `Out of Stock`), manual restock/adjustment modal, automated low-stock email alerts, and full `InventoryLog` audit trail.
- **Order Management**: View all orders and customer details, update order status across `Pending`, `Processing`, `Shipped`, `Delivered`, and `Cancelled`, view status history, and automatically restore stock on cancellation.
- **User Management**: View all registered users, inspect **individual customer details** (profile, saved addresses, order stats, and order history), activate/deactivate accounts, and permanently delete user accounts.

### Customer Panel (`/`, `/products`, `/customer`)
- **Authentication & Verification**: Register with name, email, and password; verify email via link; resend verification email; forgot/reset password; secure JWT login & logout.
- **Product Browsing**: View available products, search by name/SKU/brand, filter by category and availability, sort results, and view product details.
- **Shopping Cart & Checkout**: Add products, increase/decrease quantities, remove items, automatic guest cart merge on login, saved shipping addresses, Cash on Delivery / Online Demo payment, and atomic stock verification.
- **Order History & Tracking**: View placed orders, inspect status progress timeline, print receipts, and cancel eligible `Pending` orders.
- **Profile Management**: View personal info, update name and contact details, manage saved addresses, and change password.

### SMTP Email Integration (Nodemailer)
- **User Signup**: Account verification link email.
- **Email Verification**: Welcome confirmation email after successful verification.
- **Forgot Password**: Expiring password reset link email.
- **Password Reset / Change**: Security notification email confirming password change.
- **Order Placement**: Detailed order confirmation email.
- **Order Status Update**: Customer notification email whenever status progresses or an order is cancelled.

---

## Demo Credentials (Seeded via `npm run seed`)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@smartinventory.com` | `Admin@123456` |
| **Customer** | `customer@smartinventory.com` | `Customer@123456` |

---

## Project Structure

```text
smart-inventory-order-system/
├── .gitignore
├── render.yaml
├── README.md
├── client/          # React + Vite + Tailwind CSS frontend (Vercel)
└── server/          # Node.js + Express + Mongoose backend (Render)
```

---

## Local Setup Instructions

### 1. Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env
```
Edit `server/.env` and set your **MongoDB Atlas `MONGO_URI`**, `JWT_SECRET`, `CLIENT_URL` (`http://localhost:5173`), **SMTP** credentials, and **Cloudinary** credentials (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`).

Seed demo accounts, categories, products, and sample orders:
```bash
npm run seed
```
Run backend development server & tests:
```bash
npm run dev
npm test
```

### 2. Frontend (`client/`)
```bash
cd client
npm install
cp .env.example .env
```
Ensure `client/.env` contains:
```env
VITE_API_URL=http://localhost:5000/api
```
Start the frontend dev server or build for production:
```bash
npm run dev
npm run build
```

---

## Deployment Guide

### 1. MongoDB Atlas
1. Create a free M0 cluster in MongoDB Atlas.
2. Under **Database Access**, create a database user with `readWrite` privileges.
3. Under **Network Access**, allow access (`0.0.0.0/0` for Render/cloud hosts).
4. Copy the `mongodb+srv://...` connection string into `MONGO_URI`.

### 2. Backend Hosting (Render)
1. Push this repository to GitHub (`.gitignore` prevents `.env` files from being committed).
2. On Render, create a **Web Service** (or import `render.yaml`):
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
3. Configure all environment variables from `server/.env.example` (setting `CLIENT_URL` to your deployed Vercel URL).

### 3. Frontend Hosting (Vercel)
1. Import the GitHub repository in **Vercel**.
2. Set **Root Directory** to `client`.
3. Add environment variable:
   - `VITE_API_URL=https://your-render-backend.onrender.com/api`
4. Deploy. `client/vercel.json` handles SPA routing rewrites for all client routes.

## Product Images (Cloudinary)

- **Env vars** (server only, `server/.env`): `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. The secret is never sent to or used by the frontend.
- **Endpoints** (all require JWT + `admin` role, except the public GETs):
  - `POST /api/products` and `PUT /api/products/:id` — `multipart/form-data`; new files go in the `images` field (max 5, 5 MB each, JPEG/PNG/WebP/GIF). `existingImages` is a JSON array of `{ url, publicId }` the admin chose to keep; images not listed are removed and deleted from Cloudinary. The legacy single `image` / `imageUrl` fields still work.
  - `POST /api/products/upload-image`, `POST /api/products/delete-image` — standalone single-image helpers (unchanged; delete is limited to the `smart-inventory/products/` folder).
  - `DELETE /api/products/:id` — also deletes the product's Cloudinary images.
- Uploads are rolled back (deleted from Cloudinary) if the product cannot be saved, so failed saves leave no orphaned assets.
- Missing or broken images fall back to a placeholder on every page.
