import express from 'express';
import { sendBathEmailNotification, sendSingleEmailNotification } from '../controllers/sendEmailNotificationsController.js';
const sendEmailNotificationsRoute = express.Router();

// Handlers are passed directly so Express 5 catches a thrown error and the central error
// handler answers - a wrapper that drops the promise leaves the request hanging instead.
sendEmailNotificationsRoute.post('/sendBathEmailNotification', sendBathEmailNotification);

sendEmailNotificationsRoute.post('/sendSingleEmailNotification', sendSingleEmailNotification);

export default sendEmailNotificationsRoute;
