import express from 'express';
import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';
import {
    addNewSwiftAuditLog,
    getAllSwiftAuditLogs,
    getSwiftAuditLogByLogType,
    getSwiftAuditLogByConversionId,
    getSwiftAuditLogById,
    updateSwiftAuditLog,
    deleteSwiftAuditLog
} from '../controllers/tbSwiftAuditLogsController.js';

const tbSwiftAuditLogsRoute = express.Router();

tbSwiftAuditLogsRoute.post('/addNewSwiftAuditLog', (req, res) => {
    addNewSwiftAuditLog(req, res, pgConnectionConfig);
});

tbSwiftAuditLogsRoute.get('/getAllSwiftAuditLogs', (req, res) => {
    getAllSwiftAuditLogs(req, res, pgConnectionConfig);
});

tbSwiftAuditLogsRoute.post('/getSwiftAuditLogByLogType', (req, res) => {
    getSwiftAuditLogByLogType(req, res, pgConnectionConfig);
});

tbSwiftAuditLogsRoute.post('/getSwiftAuditLogByConversionId', (req, res) => {
    getSwiftAuditLogByConversionId(req, res, pgConnectionConfig);
});

tbSwiftAuditLogsRoute.post('/getSwiftAuditLogById', (req, res) => {
    getSwiftAuditLogById(req, res, pgConnectionConfig);
});

tbSwiftAuditLogsRoute.put('/updateSwiftAuditLog', (req, res) => {
    updateSwiftAuditLog(req, res, pgConnectionConfig);
});

tbSwiftAuditLogsRoute.delete('/deleteSwiftAuditLog', (req, res) => {
    deleteSwiftAuditLog(req, res, pgConnectionConfig);
});


export default tbSwiftAuditLogsRoute;