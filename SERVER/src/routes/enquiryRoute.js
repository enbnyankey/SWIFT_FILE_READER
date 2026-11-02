import express from 'express';
import { getPaymentDetail, searchPayments } from '../services/enquiry/enquiryData.js';

const enquiryRoute = express.Router();

const sendError = (res, error) => {
    if (!error.status) console.error('[ENQUIRY]', error.message);
    res.status(error.status || 500).json({ errorMessage: error.message });
};

// GET /enquiry/search?q=&system=all|mx|mt&status=all|printed|pending&currency=&from=&to=&minAmount=&maxAmount=&page=&pageSize=
enquiryRoute.get('/search', async (req, res) => {
    try {
        res.json({ data: await searchPayments(req.query) });
    } catch (error) {
        sendError(res, error);
    }
});

// GET /enquiry/MX/123 or /enquiry/MT/45 — full record, movement history and raw message
enquiryRoute.get('/:system/:id', async (req, res) => {
    try {
        res.json({ data: await getPaymentDetail(req.params.system, req.params.id) });
    } catch (error) {
        sendError(res, error);
    }
});

export default enquiryRoute;
