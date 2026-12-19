import { getMailTransporter } from '../config/mail.js';

export const sendEmail = async ({ to, subject, html }) => {
  const transporter = getMailTransporter();

  if (!transporter) {
    if (process.env.NODE_ENV !== 'test') {
      console.warn(`[Email skipped - SMTP not configured] To: ${to} | Subject: ${subject}`);
    }
    return { sent: false, skipped: true };
  }

  try {
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.SMTP_USER,
      to,
      subject,
      html,
    });
    return { sent: true, messageId: info.messageId };
  } catch (error) {
    console.error(`Failed to send email to ${to}:`, error.message);
    return { sent: false, error: error.message };
  }
};
