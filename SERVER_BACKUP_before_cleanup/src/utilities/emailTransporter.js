import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();

const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
const smtpPort = Number(process.env.SMTP_PORT || 587);
const smtpSecure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === 'true'
    : smtpPort === 465;

// Gmail usually requires an app password rather than the account password.
const smtpPass =
    process.env.MAIL_APP_PASSWORD ||
    process.env.GMAIL_APP_PASSWORD ||
    process.env.SMTP_PASSWORD ||
    '';

export const emailTransporter = nodemailer.createTransport({
    service: (process.env.SMTP_SERVICE || '').trim() || (smtpHost.includes('gmail.com') ? 'gmail' : undefined),
    host: process.env.SMTP_SERVICE ? undefined : smtpHost,
    port: process.env.SMTP_SERVICE ? undefined : smtpPort,
    secure: process.env.SMTP_SERVICE ? undefined : smtpSecure,
    auth: {
        user: process.env.MAIL_USERNAME || process.env.MAIL_USER,
        pass: smtpPass,
    },
});