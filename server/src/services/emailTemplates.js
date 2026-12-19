const wrapLayout = (title, bodyHtml) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
          <tr>
            <td style="background:#1e3a8a;padding:24px 32px;color:#ffffff;">
              <h1 style="margin:0;font-size:20px;font-weight:700;">Smart Inventory &amp; Order System</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background:#f9fafb;padding:18px 32px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;text-align:center;">
              This is an automated message from Smart Inventory &amp; Order Management System. Please do not reply directly.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

const ctaButton = (href, label, color = '#2563eb') => `
  <div style="margin:24px 0;">
    <a href="${href}" style="display:inline-block;background:${color};color:#ffffff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:8px;font-size:14px;">
      ${label}
    </a>
  </div>
`;

export const verifyEmailTemplate = ({ name, verifyUrl }) => ({
  subject: 'Verify your email address — Smart Inventory System',
  html: wrapLayout(
    'Verify Your Email',
    `
      <h2 style="margin-top:0;font-size:18px;color:#111827;">Hello ${name},</h2>
      <p style="line-height:1.6;color:#374151;">Thank you for registering with <strong>Smart Inventory &amp; Order Management System</strong>. Please verify your email address to activate your account.</p>
      ${ctaButton(verifyUrl, 'Verify Email Address')}
      <p style="font-size:13px;color:#6b7280;line-height:1.5;">This link will expire in 24 hours. If the button does not work, copy and paste this URL into your browser:<br/><a href="${verifyUrl}" style="color:#2563eb;word-break:break-all;">${verifyUrl}</a></p>
    `
  ),
});

export const verificationSuccessTemplate = ({ name, loginUrl }) => ({
  subject: 'Email Verified Successfully — Welcome!',
  html: wrapLayout(
    'Email Verified',
    `
      <h2 style="margin-top:0;font-size:18px;color:#065f46;">Welcome aboard, ${name}!</h2>
      <p style="line-height:1.6;color:#374151;">Your email address has been verified successfully. Your account is now active and ready to browse products, manage your cart, and place orders.</p>
      ${ctaButton(loginUrl, 'Go to Login', '#059669')}
      <p style="font-size:13px;color:#6b7280;">Thank you for choosing Smart Inventory &amp; Order Management System.</p>
    `
  ),
});

export const resetPasswordTemplate = ({ name, resetUrl }) => ({
  subject: 'Password Reset Request — Smart Inventory System',
  html: wrapLayout(
    'Password Reset',
    `
      <h2 style="margin-top:0;font-size:18px;color:#111827;">Hello ${name},</h2>
      <p style="line-height:1.6;color:#374151;">We received a request to reset your account password. Click the button below to choose a new password.</p>
      ${ctaButton(resetUrl, 'Reset Password', '#dc2626')}
      <p style="font-size:13px;color:#6b7280;line-height:1.5;">This link expires in 30 minutes. If you did not request a password reset, you can safely ignore this email.</p>
    `
  ),
});

export const passwordChangedTemplate = ({ name, loginUrl }) => ({
  subject: 'Security Alert: Your Password Was Changed',
  html: wrapLayout(
    'Password Changed',
    `
      <h2 style="margin-top:0;font-size:18px;color:#111827;">Hello ${name},</h2>
      <p style="line-height:1.6;color:#374151;">This is a confirmation that the password for your <strong>Smart Inventory &amp; Order Management System</strong> account was recently changed.</p>
      <p style="line-height:1.6;color:#374151;">If you made this change, no further action is needed. If you did not authorize this change, please contact support or reset your password immediately.</p>
      ${ctaButton(loginUrl, 'Sign In to Your Account', '#1e3a8a')}
    `
  ),
});

export const orderConfirmationTemplate = ({ name, order }) => {
  const rows = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;">${item.name} <span style="color:#6b7280;font-size:12px;">(${item.sku})</span></td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;text-align:center;">${item.quantity}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;text-align:right;">$${Number(item.subtotal).toFixed(2)}</td>
      </tr>`
    )
    .join('');

  return {
    subject: `Order Confirmed: ${order.orderNumber}`,
    html: wrapLayout(
      'Order Confirmation',
      `
        <h2 style="margin-top:0;font-size:18px;color:#111827;">Thank you for your order, ${name}!</h2>
        <p style="line-height:1.6;color:#374151;">Order <strong>${order.orderNumber}</strong> has been received and is currently <strong>${order.orderStatus}</strong>.</p>
        <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:16px 0;font-size:14px;">
          <thead>
            <tr style="background:#f3f4f6;">
              <th style="padding:8px 12px;text-align:left;">Product</th>
              <th style="padding:8px 12px;text-align:center;">Qty</th>
              <th style="padding:8px 12px;text-align:right;">Subtotal</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <p style="text-align:right;font-size:16px;font-weight:700;color:#111827;">Total: $${Number(order.totalAmount).toFixed(2)}</p>
        <p style="font-size:13px;color:#4b5563;">Shipping to: ${order.shippingAddress.fullName}, ${order.shippingAddress.street}, ${order.shippingAddress.city}, ${order.shippingAddress.country}</p>
      `
    ),
  };
};

export const orderStatusUpdateTemplate = ({ name, order, note }) => ({
  subject: `Order ${order.orderNumber} Status Updated: ${order.orderStatus}`,
  html: wrapLayout(
    'Order Status Update',
    `
      <h2 style="margin-top:0;font-size:18px;color:#111827;">Hello ${name},</h2>
      <p style="line-height:1.6;color:#374151;">The status of your order <strong>${order.orderNumber}</strong> has been updated to:</p>
      <div style="display:inline-block;padding:8px 16px;border-radius:9999px;background:#dbeafe;color:#1e40af;font-weight:700;font-size:14px;margin:8px 0;">
        ${order.orderStatus}
      </div>
      ${note ? `<p style="line-height:1.6;color:#4b5563;"><strong>Note:</strong> ${note}</p>` : ''}
      <p style="font-size:13px;color:#6b7280;margin-top:16px;">Total Amount: $${Number(order.totalAmount).toFixed(2)}</p>
    `
  ),
});

export const lowStockAlertTemplate = ({ products }) => {
  const list = products
    .map(
      (p) =>
        `<li><strong>${p.name}</strong> (SKU: ${p.sku}) — Remaining Stock: <strong>${p.stock}</strong> (Threshold: ${p.lowStockThreshold})</li>`
    )
    .join('');

  return {
    subject: 'Low Stock Alert — Action Required',
    html: wrapLayout(
      'Low Stock Alert',
      `
        <h2 style="margin-top:0;font-size:18px;color:#b45309;">Low Stock Warning</h2>
        <p style="line-height:1.6;color:#374151;">The following product(s) have reached or fallen below their low-stock threshold:</p>
        <ul style="line-height:1.8;color:#374151;">${list}</ul>
        <p style="font-size:13px;color:#6b7280;">Please restock these items from the Admin Inventory panel.</p>
      `
    ),
  };
};
