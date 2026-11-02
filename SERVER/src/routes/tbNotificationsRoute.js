import express from 'express';
import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js'
import {
    addNewNofications,
    getAllNotifications,
    getNotificationsByUserId
} from '../controllers/tbNotificationsController.js';

const tbNotificationsRoute = express.Router();

tbNotificationsRoute.post('/addNewNofications', (req, res) => {
    addNewNofications(req, res, pgConnectionConfig);
});

tbNotificationsRoute.get('/getAllNotifications', (req, res) => {
    getAllNotifications(req, res, pgConnectionConfig);
});

tbNotificationsRoute.post('/getNotificationsByUserId', (req, res) => {
    getNotificationsByUserId(req, res, pgConnectionConfig);
});

export default tbNotificationsRoute