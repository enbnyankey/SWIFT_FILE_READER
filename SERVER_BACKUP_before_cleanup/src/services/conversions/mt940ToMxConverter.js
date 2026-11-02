import xmlbuilder from "xmlbuilder";
import xml2js from 'xml2js'; // For parsing raw_xml from DB
import { pgConnectionConfig } from '../../utilities/pgConnectionConfig.js';

// Helper function to generate unique identifiers (reused)
const generateUniqueId = () => {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
};

// Helper function to generate current timestamp in ISO format (reused)
const getCurrentTimestamp = () => {
    return new Date().toISOString();
};

// Helper function to get current date in YYMMDD format (from other converters)
const getCurrentDateYYMMDD = () => {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}${month}${day}`;
};

// Helper function to generate a random numeric string of a given length (from other converters)
const generateRandomNumericString = (length) => {
    let result = '';
    const characters = '0123456789';
    for (let i = 0; i < length; i++) {
        result += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    return result;
};

// Helper function to convert YYMMDD to YYYY-MM-DD
const formatDateToISO = (yyMMDD) => {
    if (!yyMMDD || yyMMDD.length !== 6) return null;
    const year = '20' + yyMMDD.substring(0, 2);
    const month = yyMMDD.substring(2, 4);
    const day = yyMMDD.substring(4, 6);
    return `${year}-${month}-${day}`;
};

// Helper function to parse MT940 balance fields (:60F:, :62F:, :64:)
const parseMt940BalanceField = (fieldValue) => {
    if (!fieldValue) return null;
    // Example: C250422SLE11416581,86
    const match = fieldValue.match(/^(C|D)(\d{6})([A-Z]{3})([\d,]+)$/i);
    if (!match) return null;

    const [, cdInd, dateStr, currency, amountStr] = match;
    return {
        creditDebitIndicator: cdInd === 'C' ? 'CRDT' : 'DBIT',
        date: formatDateToISO(dateStr),
        currency: currency.toUpperCase(),
        amount: amountStr.replace(',', '.'),
    };
};

// Helper function to parse MT940 statement line field (:61:)
const parseMt940StatementLine = (fieldValue) => {
    if (!fieldValue) return null;
    // Example: 2504220422C169185,00NMSC1744927190
    // Example with bank ref: YYMMDDMMDDCAMOUNT TXCODE CUSTOMERREF//BANKREF
    const parts = fieldValue.split('//');
    const mainPart = parts[0];
    const bankRef = parts.length > 1 ? parts[1] : null;

    // Regex for the main part: YYMMDD(MMDD)?(C|D|RC|RD)AMOUNT(TXCODE)(CUSTOMERREF)
    // Making MMDD optional and TXCODE mandatory (4 chars)
    const match = mainPart.match(/^(\d{6})(\d{4})?(RC|RD|C|D)([0-9,]+)([A-Z0-9]{4})([A-Z0-9\/-]{0,16})$/i);
    if (!match) {
        console.warn("Could not parse MT940 statement line:", fieldValue);
        return null;
    }

    const [, valDateStr, entryDateStrOpt, cdIndRaw, amountStr, txCode, custRef] = match;

    let creditDebitIndicator = '';
    let reversalIndicator = false;
    if (cdIndRaw.toUpperCase().startsWith('R')) {
        reversalIndicator = true;
        creditDebitIndicator = cdIndRaw.toUpperCase().endsWith('C') ? 'CRDT' : 'DBIT';
    } else {
        creditDebitIndicator = cdIndRaw.toUpperCase() === 'C' ? 'CRDT' : 'DBIT';
    }

    return {
        valueDate: formatDateToISO(valDateStr),
        entryDate: entryDateStrOpt ? valDateStr.substring(0, 2) + entryDateStrOpt : formatDateToISO(valDateStr), // if MMDD is present, it's entry date, else value date is entry date
        bookingDate: formatDateToISO(valDateStr), // In camt.053, BookgDt is often the value date from :61:
        creditDebitIndicator,
        reversalIndicator,
        amount: amountStr.replace(',', '.'),
        transactionCode: txCode, // Proprietary Bank Transaction Code
        customerReference: custRef || 'NONREF', // EndToEndId
        bankReference: bankRef, // AccountServicerReference
    };
};

// Helper function to safely get nested properties (copied from other converters)
const getNestedValue = (obj, path, defaultValue = null) => {
    try {
        const value = path.split('.').reduce((acc, part) => {
            if (!acc) return undefined;
            const arrayMatch = part.match(/^(.+)\[(\d+)]$/);
            if (arrayMatch) {
                const key = arrayMatch[1];
                const index = parseInt(arrayMatch[2], 10);
                return acc[key]?.[index];
            }
            return acc[part];
        }, obj);
        return value !== undefined && value !== null ? value : defaultValue;
    } catch (e) {
        console.warn(`Error getting nested value for path "${path}":`, e);
        return defaultValue;
    }
};

// Helper function to get text content ('_') from an element node (copied from other converters)
const getTextContent = (obj, path, defaultValue = null) => {
    const element = getNestedValue(obj, path, null);
    if (typeof element === 'object' && element !== null && element._ !== undefined) {
        return element._;
    }
    if (typeof element === 'string' || typeof element === 'number') {
        return String(element);
    }
    return defaultValue;
};

// Function to fetch original camt.053 from database
async function fetchOriginalCamt053FromDb(grpMsgId, stmtId) {
    const dbClient = pgConnectionConfig;
    if (!dbClient) {
        console.warn('Database client not available for fetching original camt.053.');
        return null;
    }

    // Query using grp_hdr_msg_id (from MT940 :20:) and stmt_id (from MT940 :28C:)
    // This aligns with the ON CONFLICT clause used when saving camt.053
    const queryText = 'SELECT raw_xml FROM camt053_messages WHERE grp_hdr_msg_id = $1 AND stmt_id = $2 LIMIT 1;';
    const queryParams = [grpMsgId, stmtId];

    try {
        const result = await dbClient.query(queryText, queryParams);
        if (result.rows.length > 0 && result.rows[0].raw_xml) {
            console.log(`Original camt.053 found in DB for GrpHdrMsgId: ${grpMsgId}, StmtId: ${stmtId}`);
            return result.rows[0].raw_xml;
        }
        return null;
    } catch (dbError) {
        console.error('Error fetching original camt.053 from database:', dbError.stack);
        return null;
    }
}
export const mt940ToMxConverter = async (mt940Message) => { // Made async
    let uniqueIdentifierValue = 'PENDING_ID_MT940'; // Placeholder for uniqueId in case of early failure

    try {
        const parsedDataToBeConverted = {};

        const headerBlock1Match = mt940Message.match(/\{1:(.*?)\}/);
        const headerBlock2Match = mt940Message.match(/\{2:(.*?)\}/);

        if (headerBlock1Match) {
            parsedDataToBeConverted.tagHeaderBlock1 = headerBlock1Match[1];
        }
        if (headerBlock2Match) {
            parsedDataToBeConverted.tagHeaderBlock2 = headerBlock2Match[1];
        }

        const block4Match = mt940Message.match(/\{4:([\s\S]*?)\n-\}/s); // Ensure to capture multi-line content correctly
        if (!block4Match) {
            throw new Error("Block 4 not found or not properly terminated in MT940 message");
        }

        const block4 = block4Match[1].trim();
        const fieldRegex = /\n:(\d{2}[A-Z]?):([\s\S]*?)(?=\n:\d{2}[A-Z]?:|$)/g;

        parsedDataToBeConverted.tag61 = []; // Initialize as array
        parsedDataToBeConverted.tag86 = []; // Initialize as array

        let match;
        while ((match = fieldRegex.exec('\n' + block4)) !== null) { // Prepend newline to match first tag
            const tagName = match[1];
            const tagValue = match[2].trim();

            if (tagName === '61') {
                parsedDataToBeConverted.tag61.push(tagValue);
            } else if (tagName === '86') {
                // :86: always follows a :61: and belongs to it.
                // For simplicity in this direct conversion, we'll collect all :86:
                // and associate them sequentially with :61: entries.
                // A more robust parser would link them directly.
                parsedDataToBeConverted.tag86.push(tagValue);
            } else if (tagName === '62M') {
                parsedDataToBeConverted.tag62M = tagValue; // Capture :62M: 
            } else {
                parsedDataToBeConverted[`tag${tagName}`] = tagValue;
            }
        }

        // --- Attempt to fetch original MX (camt.053) from database ---
        let originalMxRawXml = null;
        const grpHdrMsgIdFromTag20 = parsedDataToBeConverted.tag20; // MT940 :20: -> GrpHdr.MsgId
        const stmtIdFromTag28C = parsedDataToBeConverted.tag28C?.split('/')[0]; // MT940 :28C: (Statement Number part) -> Stmt.Id

        if (grpHdrMsgIdFromTag20 && stmtIdFromTag28C) {
            originalMxRawXml = await fetchOriginalCamt053FromDb(grpHdrMsgIdFromTag20, stmtIdFromTag28C);
        }

        if (originalMxRawXml) {
            console.log("Rehydrating MX camt.053 from stored raw_xml.");
            const parser = new xml2js.Parser({ explicitArray: false, tagNameProcessors: [xml2js.processors.stripPrefix], attrNameProcessors: [xml2js.processors.stripPrefix] });
            const parsedOriginalMx = await parser.parseStringPromise(originalMxRawXml);

            // Extract uniqueIdentifierValue from the original camt.053
            const originalStmtNode = getNestedValue(parsedOriginalMx, 'DataPDU.Body.Document.BkToCstmrStmt.Stmt');
            if (originalStmtNode) {
                uniqueIdentifierValue = getTextContent(originalStmtNode, 'Acct.Id.IBAN') ||
                                      getTextContent(originalStmtNode, 'Acct.Id.Othr.Id') ||
                                      generateUniqueId();
            }

            return {
                message: originalMxRawXml,
                uniqueIdentifier: uniqueIdentifierValue,
                convertedFrom: 'MT940',
                convertedTo: 'MX940',
                status: 'success',
                error: null
            };
        }
        // --- End of DB fetch. If null, proceed with standard MT->MX conversion ---


        // --- Start XML Building ---
        const uniqueIdentifier = generateUniqueId();
        const currentTimestamp = getCurrentTimestamp();
        uniqueIdentifierValue = uniqueIdentifier; // Store the generated ID initially
        // If tag25 is available later, it will override this for the success return

        const senderBIC = parsedDataToBeConverted.tagHeaderBlock1?.substring(3, 11) || 'SENDERBIC'; // Assuming BIC is at char 4-11
        const receiverBIC = parsedDataToBeConverted.tagHeaderBlock2?.substring(4, 12) || 'RECEIVERBIC'; // Assuming BIC is at char 5-12 for O-type

        const root = xmlbuilder.create('Saa:DataPDU', { version: '1.0', encoding: 'UTF-8' })
            .att('xmlns:Saa', 'urn:swift:saa:xsd:saa.2.0')
        // Add other SAA namespaces if needed, similar to mt103ToMxConverter
        
        // Saa:Revision placed before Saa:Header as per request. Note: This may deviate from standard SAA schema.
        root.ele('Saa:Revision', '2.0.14'); 

        // SAA Header
        const saaHeader = root.ele('Saa:Header');
        const saaMessage = saaHeader.ele('Saa:Message');
        const currentDateYYMMDD = getCurrentDateYYMMDD();
        const randomEightDigits = generateRandomNumericString(8);
        saaMessage.ele('Saa:SenderReference', `${senderBIC}053$${currentDateYYMMDD}${randomEightDigits}`);
        saaMessage.ele('Saa:MessageIdentifier', 'camt.053.001.08');
        saaMessage.ele('Saa:Format', 'MX');
        saaMessage.ele('Saa:SubFormat', 'Input');
        // ... (Add Saa:Sender, Saa:Receiver, Saa:InterfaceInfo, Saa:NetworkInfo as in other converters) ...
        const saaSender = saaMessage.ele('Saa:Sender');
        saaSender.ele('Saa:DN', `ou=xxx,o=${senderBIC.toLowerCase()},o=swift`); // Example DN
        const saaReceiver = saaMessage.ele('Saa:Receiver');
        saaReceiver.ele('Saa:DN', `ou=xxx,o=${receiverBIC.toLowerCase()},o=swift`); // Example DN

        // SAA Body
        const saaBody = root.ele('Saa:Body');

        // AppHdr (head.001.001.02)
        const appHdr = saaBody.ele('AppHdr', { xmlns: 'urn:iso:std:iso:20022:tech:xsd:head.001.001.02' });
        appHdr.ele('Fr').ele('FIId').ele('FinInstnId').ele('BICFI', senderBIC + 'XXX'); // Pad to 11

        // Determine uniqueIdentifierValue based on tag25 (Account ID)
        if (parsedDataToBeConverted.tag25) {
            uniqueIdentifierValue = parsedDataToBeConverted.tag25;
        } else {
            uniqueIdentifierValue = uniqueIdentifier; // Fallback to generated if no tag25
        }
        // Populate BizMsgIdr and MsgId only with tag20 or 'NOTPROVIDED'
        const messageId = parsedDataToBeConverted.tag20 || 'NOTPROVIDED';

        appHdr.ele('To').ele('FIId').ele('FinInstnId').ele('BICFI', receiverBIC + 'XXX');   // Pad to 11
        appHdr.ele('BizMsgIdr', messageId);
        appHdr.ele('MsgDefIdr', 'camt.053.001.08');
        appHdr.ele('BizSvc', 'swift.cbprplus.02'); // Example, adjust if needed
        appHdr.ele('CreDt', currentTimestamp);
        // Store original MT header info in AppHdr.SplmtryData for potential round-trip
        const splmtryDataAppHdr = appHdr.ele('SplmtryData');
        splmtryDataAppHdr.ele('PlcAndNm', 'MT_HEADER_METADATA'); // Placeholder for where this data comes from
        const envlpAppHdr = splmtryDataAppHdr.ele('Envlp');
        const cntsAppHdr = envlpAppHdr.ele('Cnts');
        if (parsedDataToBeConverted.tagHeaderBlock1) {
            const item1 = cntsAppHdr.ele('Item');
            item1.ele('Tp', 'OrigBlock1');
            item1.ele('Val', parsedDataToBeConverted.tagHeaderBlock1);
        }
        if (parsedDataToBeConverted.tagHeaderBlock2) {
            const item2 = cntsAppHdr.ele('Item');
            item2.ele('Tp', 'OrigBlock2');
            item2.ele('Val', parsedDataToBeConverted.tagHeaderBlock2);
        }
        if (parsedDataToBeConverted.tag20) { // Store original :20:
            const itemTag20 = cntsAppHdr.ele('Item');
            itemTag20.ele('Tp', 'OrigTag20');
            itemTag20.ele('Val', parsedDataToBeConverted.tag20);
        }


        // Document (camt.053.001.08)
        const document = saaBody.ele('Document', { xmlns: 'urn:iso:std:iso:20022:tech:xsd:camt.053.001.08' });
        const bkToCstmrStmt = document.ele('BkToCstmrStmt');

        // Group Header
        const grpHdr = bkToCstmrStmt.ele('GrpHdr');
        grpHdr.ele('MsgId', messageId);
        grpHdr.ele('CreDtTm', currentTimestamp);
        // Optional: <MsgPgntn> if statement is paginated

        // Statement
        const stmt = bkToCstmrStmt.ele('Stmt');
        stmt.ele('Id', parsedDataToBeConverted.tag28C || parsedDataToBeConverted.tag20 || `STMT_${uniqueIdentifier}`); // Statement ID from :28C: or :20:

        if (parsedDataToBeConverted.tag28C) {
            const stmtParts = parsedDataToBeConverted.tag28C.split('/');
            stmt.ele('LglSeqNb', stmtParts[0]); // Legal Sequence Number
            // Optionally, if there's a page number: stmt.ele('ElctrncSeqNb', stmtParts[1]);
        }

        // Balances (:60F:, :62F:, :64:) - parse them first to get currency and statement date
        const acct = stmt.ele('Acct');
        if (parsedDataToBeConverted.tag25) {
            // Basic check if it looks like an IBAN, otherwise use Othr
            if (parsedDataToBeConverted.tag25.match(/^[A-Z]{2}[0-9]{2}[A-Z0-9]{0,30}$/)) {
                acct.ele('Id').ele('IBAN', parsedDataToBeConverted.tag25);
            } else {
                acct.ele('Id').ele('Othr').ele('Id', parsedDataToBeConverted.tag25);
            }
        }

        const openingBalance = parseMt940BalanceField(parsedDataToBeConverted.tag60F);
        if (openingBalance) {
            const bal60 = stmt.ele('Bal');
            bal60.ele('Tp').ele('CdOrPrtry').ele('Cd', 'OPBD'); // Opening Booked
            bal60.ele('CdtDbtInd', openingBalance.creditDebitIndicator);
            bal60.ele('Amt', openingBalance.amount).att('Ccy', openingBalance.currency);
            bal60.ele('Dt').ele('Dt', openingBalance.date);
        }

        // Set Stmt.CreDtTm from opening balance date or current timestamp as fallback
        const stmtCreationDate = openingBalance ? openingBalance.date + "T00:00:00Z" : currentTimestamp;
        stmt.ele('CreDtTm', stmtCreationDate);

        const statementCurrency = openingBalance?.currency || parseMt940BalanceField(parsedDataToBeConverted.tag62F)?.currency || 'XXX';
        if (statementCurrency !== 'XXX' && getNestedValue(acct, 'Ccy') === null) { // Add Acct.Ccy if not already there
            acct.ele('Ccy', statementCurrency);
        }

        const closingBalance = parseMt940BalanceField(parsedDataToBeConverted.tag62F);
        if (closingBalance) {
            const bal62 = stmt.ele('Bal');
            bal62.ele('Tp').ele('CdOrPrtry').ele('Cd', 'CLBD'); // Closing Booked
            bal62.ele('CdtDbtInd', closingBalance.creditDebitIndicator);
            bal62.ele('Amt', closingBalance.amount).att('Ccy', closingBalance.currency);
            bal62.ele('Dt').ele('Dt', closingBalance.date);
        }

        // Interim Closing Booked Balance (:62M:)
        const interimClosingBalance = parseMt940BalanceField(parsedDataToBeConverted.tag62M);
        if (interimClosingBalance) {
            const bal62M = stmt.ele('Bal');
            bal62M.ele('Tp').ele('CdOrPrtry').ele('Cd', 'ITBD'); // Interim Booked
            bal62M.ele('CdtDbtInd', interimClosingBalance.creditDebitIndicator);
            bal62M.ele('Amt', interimClosingBalance.amount).att('Ccy', interimClosingBalance.currency);
            bal62M.ele('Dt').ele('Dt', interimClosingBalance.date);
        }
        
        if (parsedDataToBeConverted.tag64) {
            const availableBalance = parseMt940BalanceField(parsedDataToBeConverted.tag64);
            if (availableBalance) {
                const bal64 = stmt.ele('Bal');
                bal64.ele('Tp').ele('CdOrPrtry').ele('Cd', 'CLAV'); // Closing Available
                bal64.ele('CdtDbtInd', availableBalance.creditDebitIndicator);
                bal64.ele('Amt', availableBalance.amount).att('Ccy', availableBalance.currency);
                bal64.ele('Dt').ele('Dt', availableBalance.date);
            }
        }


        // Statement Entries (:61: and :86:)
        // Assuming tag61 and tag86 are arrays of the same length from your parser
        for (let i = 0; i < parsedDataToBeConverted.tag61.length; i++) {
            const entryData = parseMt940StatementLine(parsedDataToBeConverted.tag61[i]); // This helper needs to exist and be correct
            if (!entryData) continue;

            const ntry = stmt.ele('Ntry');
            ntry.ele('Amt', entryData.amount).att('Ccy', openingBalance?.currency || closingBalance?.currency || 'XXX'); // Use statement currency
            ntry.ele('CdtDbtInd', entryData.creditDebitIndicator);
            if (entryData.reversalIndicator) {
                ntry.ele('RvslInd', 'true');
            }
            ntry.ele('Sts', 'BOOK'); // Assuming booked entries
            if (entryData.bookingDate) {
                ntry.ele('BookgDt').ele('Dt', entryData.bookingDate);
            }
            if (entryData.valueDate) {
                ntry.ele('ValDt').ele('Dt', entryData.valueDate);
            }
            // Optional: NtryRef (Entry Reference)

            const ntryDtls = ntry.ele('NtryDtls');
            const txDtls = ntryDtls.ele('TxDtls');

            const refs = txDtls.ele('Refs');
            if (entryData.customerReference && entryData.customerReference !== 'NONREF') {
                refs.ele('EndToEndId', entryData.customerReference);
            }
            if (entryData.bankReference) {
                refs.ele('AcctSvcrRef', entryData.bankReference);
            }
            // Add AmtDtls
            if (entryData.amount && statementCurrency) {
                txDtls.ele('AmtDtls').ele('TxAmt').ele('Amt', entryData.amount).att('Ccy', statementCurrency);
            }


            if (entryData.transactionCode) {
                txDtls.ele('BkTxCd').ele('Prtry').ele('Cd', entryData.transactionCode);
                // Optionally add <Issr> if known
            }

            // Add :86: content
            if (parsedDataToBeConverted.tag86[i]) {
                const rmtInfNode = txDtls.ele('RmtInf'); // Map to RmtInf.Ustrd
                rmtInfNode.ele('Ustrd', parsedDataToBeConverted.tag86[i].replace(/\n/g, ' '));
            }
        }
        // Optional: <AddtlStmtInf> for overall statement information

        const mxXmlString = root.end({ pretty: true });

        return {
            message: mxXmlString,
            uniqueIdentifier: uniqueIdentifierValue,
            convertedFrom: 'MT940',
            convertedTo: 'MX940', // Or 'camt.053'
            status: 'success',
            error: null
        };

    } catch (error) {
        console.error('Error converting MT940 to MX (camt.053):', error);
        return {
            message: null,
            uniqueIdentifier: uniqueIdentifierValue === 'PENDING_ID_MT940' ? 'UNKNOWN_CONVERSION_FAILURE_MT940' : uniqueIdentifierValue,
            convertedFrom: 'MT940',
            convertedTo: 'MX940',
            status: 'failed', // Corrected status
            error: `MT940 to MX Conversion Error: ${error.message}`
        };
    }
};
