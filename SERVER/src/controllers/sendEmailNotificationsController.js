import { emailTransporter } from "../utilities/emailTransporter.js"

// The address mail is sent from. Same order as the password-reset email (accountService.js),
// so any one of these settings in SERVER/.env is enough.
const senderAddress = () =>
    process.env.EMAIL_FROM || process.env.MAIL_FROM || process.env.MAIL_USERNAME || process.env.MAIL_USER;

const isEmailText = (value) => typeof value === 'string' && value.trim() !== '';

export const sendBathEmailNotification = async (req, res) => {
    const { subject, message, html, receiverEmail } = req.body || {};
    if (!Array.isArray(receiverEmail) || receiverEmail.length === 0 || !receiverEmail.every(isEmailText)) {
        return res.status(400).json({ errorMessage: 'Missing or invalid "receiverEmail" field: must be a non-empty array of email addresses.' });
    }
    if (!subject || (!message && !html)) {
        return res.status(400).json({ errorMessage: 'Missing required fields: subject, and message or html content.' });
    }
    const mailOptions = {
        from: senderAddress(),
        to: receiverEmail.map((address) => address.trim()),
        subject: subject,
        text: message,
        html: html,
    };
    try {
        const result = await emailTransporter.sendMail(mailOptions);
        return res.status(200).json({ message: 'Batch email sent successfully!', messageId: result.messageId });
    } catch (error) {
        console.error('Error sending email:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while sending batch email notification.' });
    }

}

export const sendSingleEmailNotification = async (req, res) => {
    const { subject, message, html, receiverEmail } = req.body || {};
    if (!isEmailText(receiverEmail)) {
        return res.status(400).json({ errorMessage: 'Missing or invalid "receiverEmail" field: must be a single email address string.' });
    }
    if (!subject || (!message && !html)) {
        return res.status(400).json({ errorMessage: 'Missing required fields: subject, and message or html content.' });
    }
    const mailOptions = {
        from: senderAddress(),
        to: receiverEmail.trim(),
        subject: subject,
        text: message,
        html: html,
    };
    try {
        const result = await emailTransporter.sendMail(mailOptions);
        return res.status(200).json({ message: 'Email sent successfully!', messageId: result.messageId });
    } catch (error) {
        console.error('Error sending email:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while sending email notification.' });
    }
}

export const sendEmailsForInternalUse = async (receiverEmail, subject, content, isHtml = false) => {
    if (!receiverEmail || (Array.isArray(receiverEmail) && receiverEmail.length === 0) || (typeof receiverEmail !== 'string' && !Array.isArray(receiverEmail))) {
        console.error('Internal Email Error: Invalid or missing "receiverEmail" address(es).');
        return false;
    }
    if (!subject) {
        console.error('Internal Email Error: Missing "subject".');
        return false;
    }
    if (!content) {
        console.error('Internal Email Error: Missing "content".');
        return false;
    }

    const to = receiverEmail;
    const recipients = Array.isArray(to) ? to.join(', ') : to;
    const mailOptions = {
        from: senderAddress(),
        to,
        subject: subject,
    };

    if (isHtml) {
        mailOptions.html = content;
    } else {
        mailOptions.text = content;
    }

    try {
        const info = await emailTransporter.sendMail(mailOptions);
        console.log(`Internal email sent successfully. To: ${recipients}. Subject: "${subject}". Message ID: ${info.messageId}`);
        return true; // Indicate success
    } catch (error) {
        console.error(`Internal Email Error sending to ${recipients}. Subject: "${subject}". Error:`, error);
        return false; // Indicate failure
    }
}
