import express from 'express';
import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';
import {
    addNewSwiftConversion,
    getAllSwiftConversions,
    getSwiftConversionByType,
    getSwiftConversionById,
    updateSwiftConversion,
    deleteSwiftConversion,
    getCountOfSwiftConversions,
    getCountByType,
    getConversionStats
} from '../controllers/tbSwiftConversionsController.js';

const tbSwiftConversionsroute = express.Router();

// end-point to add a new swift conversion
tbSwiftConversionsroute.post('/addNewSwiftConversion', (req, res) => {
    addNewSwiftConversion(req, res, pgConnectionConfig);
});

tbSwiftConversionsroute.get('/getAllSwiftConversions', (req, res) => {
    getAllSwiftConversions(req, res, pgConnectionConfig);
});

tbSwiftConversionsroute.post('/getSwiftConversionByType', (req, res) => {
    getSwiftConversionByType(req, res, pgConnectionConfig);
});

tbSwiftConversionsroute.post('/getSwiftConversionById', (req, res) => {
    getSwiftConversionById(req, res, pgConnectionConfig);
});

tbSwiftConversionsroute.put('/updateSwiftConversion', (req, res) => {
    updateSwiftConversion(req, res, pgConnectionConfig);
});

tbSwiftConversionsroute.delete('/deleteSwiftConversion', (req, res) => {
    deleteSwiftConversion(req, res, pgConnectionConfig);
});

tbSwiftConversionsroute.get('/getCountOfSwiftConversions', (req, res) => {
    getCountOfSwiftConversions(req, res, pgConnectionConfig);
});

tbSwiftConversionsroute.get('/getCountByType', (req, res) =>{
    getCountByType(req, res, pgConnectionConfig)
});
tbSwiftConversionsroute.get('/getConversionStats', (req, res )=>{
    getConversionStats(req, res, pgConnectionConfig)
});
export default tbSwiftConversionsroute;