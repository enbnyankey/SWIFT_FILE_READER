import express from 'express';
import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';
import { addNewDirectoryPathAndTime,getAllDirectoryPathsAndTime, getLatestDirectoryPathAndTime,getLatestLocalAndNetworkPaths  } from '../controllers/tbScheduledPathAndTimeController.js';

const tbScheduledPathAndTimeRoute = express.Router();

tbScheduledPathAndTimeRoute.post('/addNewDirectoryPathAndTime', (req, res) => {
    addNewDirectoryPathAndTime(req, res, pgConnectionConfig);
});

tbScheduledPathAndTimeRoute.get('/getAllDirectoryPathsAndTime', (req, res) => {
    getAllDirectoryPathsAndTime(req, res, pgConnectionConfig);
});

tbScheduledPathAndTimeRoute.get('/getLatestLocalAndNetworkPaths', (req, res) => {
    getLatestLocalAndNetworkPaths(req, res, pgConnectionConfig);
});

tbScheduledPathAndTimeRoute.get('/getLatestDirectoryPathAndTime', (req, res) => {
    getLatestDirectoryPathAndTime (req, res, pgConnectionConfig);
});

export default tbScheduledPathAndTimeRoute;