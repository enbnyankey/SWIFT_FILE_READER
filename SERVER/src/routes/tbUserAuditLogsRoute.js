import express from 'express';
import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';
import {
    addUserAuditLog,
    getAllUserAuditLogs,
    getUserAuditLogById,
    getUserAuditLogByUserName,
    updateUserAuditLog,
} from '../controllers/tbUserAuditLogsController.js';

const tbUserAuditLogRoute = express.Router();

tbUserAuditLogRoute.post('/addUserAuditLog', (req, res) => {
    addUserAuditLog(req, res, pgConnectionConfig);
});

tbUserAuditLogRoute.get('/getAllUserAuditLogs', (req, res) => {
    getAllUserAuditLogs(req, res, pgConnectionConfig);
});

tbUserAuditLogRoute.post('/getUserAuditLogById', (req, res) => {
    getUserAuditLogById(req, res, pgConnectionConfig);
});

tbUserAuditLogRoute.post('/getUserAuditLogByUserName', (req, res) => {
    getUserAuditLogByUserName(req, res, pgConnectionConfig);
});

tbUserAuditLogRoute.put('/updateUserAuditLog', (req, res) => {
    updateUserAuditLog(req, res, pgConnectionConfig);
});


export default tbUserAuditLogRoute;