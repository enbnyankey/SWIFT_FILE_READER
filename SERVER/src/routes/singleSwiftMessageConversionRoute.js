import express from "express";
import { mt103ToMxConverter } from "../services/conversions/mt103ToMxConverter.js";
import { mt940ToMxConverter } from "../services/conversions/mt940ToMxConverter.js";
import { mt202ToMxConverter } from "../services/conversions/mt202ToMxConverter.js";
import { mx103ToMtConverter } from "../services/conversions/mx103ToMtConverter.js";
import { mx940ToMtConverter } from "../services/conversions/mx940ToMtConverter.js";
import { mx202ToMtConverter } from "../services/conversions/mx202ToMtConverter.js";
import path from "path";
import { fileURLToPath } from "url";

const singleSwiftMessageConversionRoute = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

singleSwiftMessageConversionRoute.post("/singleSwiftMessageConversionRoute", async (req, res) => {
    try {
        const { messageType, message } = req.body;

        if (!messageType || !message) {
            return res.status(400).json({ errorMessage: 'All fields are required' });
        }

        if (messageType === 'MT103') {
            const conversionResult = await mt103ToMxConverter(message);
            return res.status(200).json({ conversionResult });
        } else if (messageType === 'MT940') {
            const conversionResult = await mt940ToMxConverter(message);
            return res.status(200).json({ conversionResult });
        } else if (messageType === 'MT202') {
            const conversionResult = await mt202ToMxConverter(message);
            return res.status(200).json({ conversionResult });
        } else if (messageType === 'MX103') {
            const conversionResult = await mx103ToMtConverter(message);
            return res.status(200).json({ conversionResult });
        } else if (messageType === 'MX940') {
            const conversionResult = await mx940ToMtConverter(message);
            return res.status(200).json({ conversionResult });
        } else if (messageType === 'MX202') {
            const conversionResult = await mx202ToMtConverter(message);
            return res.status(200).json({ conversionResult });
        } else {
            return res.status(400).json({ errorMessage: 'Unsupported message type' });
        }

    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ errorMessage: 'Encountered an error while converting the message' });
    }
})

export default singleSwiftMessageConversionRoute;
