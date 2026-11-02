import express from "express";
import { pgConnectionConfig } from "../utilities/pgConnectionConfig.js";
import {
    getAllPrinters,
    getPrinterById,
    addNewPrinter,
    deletePrinterById,
    getLatestPrinterId,
    getLastTwoPrinters,
    getPrintersForInternalUse
} from "../controllers/tbPrinterController.js";
const tbPrintersRoute = express.Router();

tbPrintersRoute.get('/getPrinters', (req, res) => {
    getAllPrinters(req, res, pgConnectionConfig);
});
tbPrintersRoute.get('/getPrinterById/:printerId', (req, res) => {
    getPrinterById(req, res, pgConnectionConfig);
});
tbPrintersRoute.post('/addNewPrinter', (req, res) => {
    addNewPrinter(req, res, pgConnectionConfig);
});
tbPrintersRoute.delete('/deletePrinter/:printerId', (req, res) => {
    deletePrinterById(req, res, pgConnectionConfig);
});
tbPrintersRoute.get('/getLatestPrinter', (req, res) => {
    getLatestPrinterId(req, res, pgConnectionConfig);
});
tbPrintersRoute.get('/getLastTwoPrinters', (req, res) => {
    getLastTwoPrinters(req, res, pgConnectionConfig);
});

tbPrintersRoute.get('/getPrintersForInternalUse', (req, res) => {
    getLastTwoPrinters(req, res, pgConnectionConfig);
});

export default tbPrintersRoute;