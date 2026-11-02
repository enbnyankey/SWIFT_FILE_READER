import express from 'express';
import { sendBathEmailNotification, sendSingleEmailNotification } from '../controllers/sendEmailNotificationsController.js';
const sendEmailNotificationsRoute = express.Router();

sendEmailNotificationsRoute.post('/sendBathEmailNotification', (req, res) => {
    sendBathEmailNotification(req, res);
});

sendEmailNotificationsRoute.post('/sendSingleEmailNotification', (req, res) => {
    sendSingleEmailNotification(req, res);
});

export default sendEmailNotificationsRoute;