import express from 'express';
import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';
import {
    getAllFileTransferAndAuditLog,
    getFileTransferAndAuditLogCount,
    testFileTransferWithBackup,
    testSimpleFileTransfer
} from '../controllers/tbFileTransferAndAuditLogController.js';

const tbFileTransferAndAuditLogRoute = express.Router();

tbFileTransferAndAuditLogRoute.get('/getAllFileTransferAndAuditLog', (req, res) => {
    getAllFileTransferAndAuditLog(req, res, pgConnectionConfig);
});

tbFileTransferAndAuditLogRoute.get('/getFileTransferAndAuditLogCount', (req, res) => {
    getFileTransferAndAuditLogCount(req, res, pgConnectionConfig);
});

tbFileTransferAndAuditLogRoute.post('/testSimpleFileTransfer', (req, res) => {
    testSimpleFileTransfer(req, res);
});

tbFileTransferAndAuditLogRoute.post('/testFileTransferWithBackup', (req, res) => {
    testFileTransferWithBackup(req, res);
});

export default tbFileTransferAndAuditLogRoute;