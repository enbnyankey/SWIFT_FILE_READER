import express from 'express';
import { sendSwiftFileToPrinter, getPrinterStatus } from '../controllers/printerController.js';

const printerRoute = express.Router();

printerRoute.post('/sendSwiftFile', (req, res) => {
    sendSwiftFileToPrinter(req, res);
});

/**
 * GET /printerFiles/status?printerUrl=ipp://192.168.1.100:631/ipp/printer
 * Get printer status including paper, toner, errors
 */
printerRoute.get('/status', (req, res) => {
    getPrinterStatus(req, res);
});

export default printerRoute;

