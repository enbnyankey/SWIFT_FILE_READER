import { sendEmailsForInternalUse } from "./sendEmailNotificationsController.js";

export const addNewNofications = async (req, res, pgConnection) => {
    try {
        const { userId, type, message, createdAt, receiversEmail } = req.body;
        if (!userId || !type || !message || !createdAt || !receiversEmail) {
            return res.status(400).json({ errorMessage: 'All fields are required' });
        }
        const query = `
            INSERT INTO TB_NOTIFICATIONS (USER_ID, TYPE, MESSAGE, CREATED_AT, RECEIVER_EMAIL)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING NOTIFICATION_ID
        `;
        const values = [userId, type, message, createdAt, receiversEmail];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            // Send email notification to the user
            const emailSent = await sendEmailsForInternalUse(receiversEmail, type, message, false);
            if (!emailSent) {
                console.warn(`Notification ${result.rows[0].notification_id} created, but failed to send email notification to ${receiversEmail}.`);
            }
            // Notification created (and email attempted), return success
            return res.status(200).json({ message: 'New notification added successfully', notificationId: result.rows[0].notification_id });
        } else {
            return res.status(400).json({ errorMessage: 'Failed to add new notification' });
        }
    } catch (error) {
        console.error('Error add new notification:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while adding new notification' });
    }
}

// Corrected parameter order (req, res)
export const getAllNotifications = async (req, res, pgConnection) => {
    try {
        const query = `
        SELECT * FROM TB_NOTIFICATIONS
     `;
        const result = await pgConnection.query(query);
        if (result.rowCount > 0) {
            return res.status(200).json({ notifications: result.rows });
        } else {
            return res.status(404).json({ errorMessage: 'No notifications found' });
        }
    } catch (error) {
        console.error('An error occured while fetching all notifications:', error)
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching all notifications' })
    }
}

// Corrected parameter order (req, res)
export const getNotificationsByUserId = async (req, res, pgConnection) => {
    try {
        const { userId } = req.body;
        if (!userId) {
            return res.status(400).json({ errorMessage: 'User ID is required' });
        }
        const query = `
            SELECT * FROM TB_NOTIFICATIONS WHERE USER_ID = $1
        `;
        const values = [userId];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ notifications: result.rows })
        } else {
            return res.status(404).json({ errorMessage: `No notications found with the given user id: ${userId}` })
        }
    } catch (error) {
        console.error('An error occured while fetching all notifications');
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching all notifications' })
    }
}
