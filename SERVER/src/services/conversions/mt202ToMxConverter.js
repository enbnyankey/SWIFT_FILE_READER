import xmlbuilder from "xmlbuilder";
import xml2js from 'xml2js'; // For parsing raw_xml from DB
import { pgConnectionConfig } from '../../utilities/pgConnectionConfig.js';

// Helper function to generate unique identifiers
const generateUniqueId = () => {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
};

// Helper function to generate current timestamp in ISO format
const getCurrentTimestamp = () => {
    return new Date().toISOString();
};

// Helper function to get current date in YYYY-MM-DD format
const getCurrentDate = () => {
    return new Date().toISOString().split('T')[0];
};

// Helper function to get current date in YYMMDD format
const getCurrentDateYYMMDD = () => {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}${month}${day}`;
};

// Helper function to generate a random numeric string of a given length
const generateRandomNumericString = (length) => {
    let result = '';
    const characters = '0123456789';
    for (let i = 0; i < length; i++) {
        result += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    return result;
};

// Helper function to parse MT202 amount field (format: YYMMDDCCYAMOUNT)
const parseMt202AmountField = (amountField) => {
    if (!amountField) return { date: null, currency: null, amount: null };

    // Extract date (YYMMDD), currency (3 chars), and amount
    const match = amountField.match(/^(\d{6})([A-Z]{3})([\d,\.]+)$/);
    if (!match) return { date: null, currency: null, amount: null };

    const [, dateStr, currency, amountStr] = match;
    const amount = amountStr.replace(',', '.');

    // Convert YYMMDD to YYYY-MM-DD (assuming 20xx for years)
    const year = '20' + dateStr.substr(0, 2);
    const month = dateStr.substr(2, 2);
    const day = dateStr.substr(4, 2);
    const date = `${year}-${month}-${day}`;

    return { date, currency, amount };
};

// Helper function to parse account/BIC information (can be reused from mt103ToMxConverter)
const parseAccountInfo = (fieldValue) => {
    if (!fieldValue) return { account: null, bic: null, name: null };

    const lines = fieldValue.split('\n').map(line => line.trim()).filter(line => line);
    let account = null;
    let bic = null;
    let name = [];

    lines.forEach(line => {
        if (line.startsWith('/')) account = line.substring(1);
        else if (line.length === 8 || line.length === 11) bic = line;
        else name.push(line);
    });
    return { account, bic, name: name.join(' ') };
};

// Helper function to ensure BIC is 11 characters (copied from mt103ToMxConverter.js)
const get11CharBIC = (bicCandidate) => {
    if (!bicCandidate || typeof bicCandidate !== 'string') return 'UNKNOWNBICXXX';
    const bic = bicCandidate.toUpperCase();
    if (bic.length === 8) return bic + 'XXX';
    if (bic.length === 11) return bic;
    return (bic.substring(0, 8) + 'XXX').substring(0, 11); // Fallback
};

// Helper function to safely get nested properties (copied from mt103ToMxConverter.js)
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

// Helper function to get text content ('_') from an element node (copied from mt103ToMxConverter.js)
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

// Function to fetch original pacs.009 from database
async function fetchOriginalPacs009FromDb(instrId, txId) { // Using InstrId (from :20:) and TxId (from :21:)
    const dbClient = pgConnectionConfig;
    if (!dbClient) {
        console.warn('Database client not available for fetching original pacs.009.');
        return null;
    }

    // Prioritize query by instr_id (MT202 :20:), then tx_id (MT202 :21:)
    const queryText = instrId 
        ? 'SELECT raw_xml FROM pacs009_messages WHERE instr_id = $1 LIMIT 1;'
        : (txId ? 'SELECT raw_xml FROM pacs009_messages WHERE tx_id = $1 LIMIT 1;' : '');
    
    if (!queryText) return null;
    const queryParams = instrId ? [instrId] : [txId];

    try {
        const result = await dbClient.query(queryText, queryParams);
        return (result.rows.length > 0 && result.rows[0].raw_xml) ? result.rows[0].raw_xml : null;
    } catch (dbError) {
        console.error('Error fetching original pacs.009 from database:', dbError.stack);
        return null;
    }
}
export const mt202ToMxConverter = async (mt202Message) => { // Made async
    let uniqueIdentifierValue = 'PENDING_ID_MT202'; // Placeholder for uniqueId in case of early failure

    try {
        const parsedDataToBeConverted = {};

        // Extract header blocks 1 and 2
        const headerBlock1Match = mt202Message.match(/\{1:(.*?)\}/);
        const headerBlock2Match = mt202Message.match(/\{2:(.*?)\}/);

        if (headerBlock1Match) {
            parsedDataToBeConverted.tagHeaderBlock1 = headerBlock1Match[1];
        }

        if (headerBlock2Match) {
            parsedDataToBeConverted.tagHeaderBlock2 = headerBlock2Match[1];
        }

        // Extract body block (block 4)
        const block4Match = mt202Message.match(/\{4:(.*?)\}/s);
        if (!block4Match) {
            throw new Error("Block 4 not found in the MT202 message");
        }

        const block4 = block4Match[1];
        const fieldRegex = /:(\d{2}[A-Z]?):([\s\S]*?)(?=\n:\d{2}[A-Z]?:|\n?$)/g;
        const messageFields = [];

        let match;
        while ((match = fieldRegex.exec(block4)) !== null) {
            messageFields.push({
                tag: match[1],
                value: match[2].trim()
            });
        }

        // Map the fields to the MX format
        messageFields.forEach(field => {
            if (field.tag === '20') {
                parsedDataToBeConverted.tag20 = field.value;
            } else if (field.tag === '21') {
                parsedDataToBeConverted.tag21 = field.value;
            } else if (field.tag === '32A') {
                parsedDataToBeConverted.tag32A = field.value;
            } else if (field.tag === '52A') {
                parsedDataToBeConverted.tag52A = field.value;
            } else if (field.tag === '52D') {
                parsedDataToBeConverted.tag52D = field.value;
            } else if (field.tag === '53A') {
                parsedDataToBeConverted.tag53A = field.value;
            } else if (field.tag === '53B') {
                parsedDataToBeConverted.tag53B = field.value;
            } else if (field.tag === '53D') {
                parsedDataToBeConverted.tag53D = field.value;
            } else if (field.tag === '54A') {
                parsedDataToBeConverted.tag54A = field.value;
            } else if (field.tag === '54B') {
                parsedDataToBeConverted.tag54B = field.value;
            } else if (field.tag === '54D') {
                parsedDataToBeConverted.tag54D = field.value;
            } else if (field.tag === '56A') {
                parsedDataToBeConverted.tag56A = field.value;
            } else if (field.tag === '56C') {
                parsedDataToBeConverted.tag56C = field.value;
            } else if (field.tag === '56D') {
                parsedDataToBeConverted.tag56D = field.value;
            } else if (field.tag === '57A') {
                parsedDataToBeConverted.tag57A = field.value;
            } else if (field.tag === '57B') {
                parsedDataToBeConverted.tag57B = field.value;
            } else if (field.tag === '57D') {
                parsedDataToBeConverted.tag57D = field.value;
            } else if (field.tag === '58A') {
                parsedDataToBeConverted.tag58A = field.value;
            } else if (field.tag === '58D') {
                parsedDataToBeConverted.tag58D = field.value;
            } else if (field.tag === '72') {
                parsedDataToBeConverted.tag72 = field.value;
            }
        });

        // --- Attempt to fetch original MX (pacs.009) from database ---
        let originalMxRawXml = null;
        const instrIdFromTag20 = parsedDataToBeConverted.tag20;
        const txIdFromTag21 = parsedDataToBeConverted.tag21;
        // UETR from Block 3 could also be a lookup key if MT202s carry it in your system
        // const uetrFromBlock3 = parsedDataToBeConverted.tagHeaderBlock3?.match(/\{121:([a-f0-9-]+)\}/i)?.[1];

        if (instrIdFromTag20) {
            originalMxRawXml = await fetchOriginalPacs009FromDb(instrIdFromTag20, null);
        }
        if (!originalMxRawXml && txIdFromTag21) {
            originalMxRawXml = await fetchOriginalPacs009FromDb(null, txIdFromTag21);
        }

        if (originalMxRawXml) {
            console.log("Rehydrating MX pacs.009 from stored raw_xml.");
            const parser = new xml2js.Parser({ explicitArray: false, tagNameProcessors: [xml2js.processors.stripPrefix], attrNameProcessors: [xml2js.processors.stripPrefix] });
            const parsedOriginalMx = await parser.parseStringPromise(originalMxRawXml);
            
            const originalDoc = getNestedValue(parsedOriginalMx, 'DataPDU.Body.Document.FIToFICdtTrf'); // FIToFICdtTrf for pacs.009
            if (originalDoc) {
                const originalPaymentInfo = getNestedValue(originalDoc, 'CdtTrfTxInf');
                // For pacs.009, unique ID might be InstgAgtAcct or InstrId
                uniqueIdentifierValue = getTextContent(originalPaymentInfo, 'InstgAgtAcct.Id.Othr.Id') || getTextContent(originalPaymentInfo, 'PmtId.InstrId') || generateUniqueId();
            }
            return {
                message: originalMxRawXml,
                uniqueIdentifier: uniqueIdentifierValue,
                convertedFrom: 'MT202',
                convertedTo: 'MX202', // Or 'pacs.009'
                status: 'success',
                error: null
            };
        }
        // --- End of DB fetch. If null, proceed with standard MT->MX conversion ---

        // Generate unique identifiers and timestamps
        const uniqueIdentifier = generateUniqueId();
        const currentTimestamp = getCurrentTimestamp();

        // Determine the primary identifier for uniqueIdentifierValue based on specified tags
        // Fallback to the generated uniqueIdentifier if no account is found.
        let primaryIdentifier = null;
        const orderingInstTagValue = parsedDataToBeConverted.tag52A || parsedDataToBeConverted.tag52D;
        if (orderingInstTagValue) {
            const orderingInstInfo = parseAccountInfo(orderingInstTagValue);
            if (orderingInstInfo && orderingInstInfo.account) {
                primaryIdentifier = orderingInstInfo.account;
            }
        }

        if (!primaryIdentifier) {
            const sendersCorrTagValue = parsedDataToBeConverted.tag53A || parsedDataToBeConverted.tag53B || parsedDataToBeConverted.tag53D;
            if (sendersCorrTagValue) {
                const sendersCorrInfo = parseAccountInfo(sendersCorrTagValue);
                if (sendersCorrInfo && sendersCorrInfo.account) {
                    primaryIdentifier = sendersCorrInfo.account;
                }
            }
        }
        uniqueIdentifierValue = primaryIdentifier || uniqueIdentifier;

        // Parse amount information from :32A:
        const settlementAmountInfo = parseMt202AmountField(parsedDataToBeConverted.tag32A);

        // Extract sender and receiver BICs from header blocks
        const senderLTAddress_from_b1 = parsedDataToBeConverted.tagHeaderBlock1?.substr(3, 11); // Get 11 char LT Address
        const receiverLTAddress_from_b2 = parsedDataToBeConverted.tagHeaderBlock2?.substr(4, 11); // Get 11 char LT Address

        const saaSenderBIC = get11CharBIC(senderLTAddress_from_b1);
        const saaReceiverBIC = get11CharBIC(receiverLTAddress_from_b2);

         // messageId should use the truly unique generated ID to avoid collisions
        const messageId = parsedDataToBeConverted.tag20;
        
        // Build MX XML using xmlbuilder (Saa:DataPDU envelope)
        const root = xmlbuilder.create('Saa:DataPDU', { version: '1.0', encoding: 'UTF-8' })
            .att('xmlns:Saa', 'urn:swift:saa:xsd:saa.2.0')
            .att('xmlns:Sw', 'urn:swift:snl:ns.Sw')
            .att('xmlns:SwInt', 'urn:swift:snl:ns.SwInt')
            .att('xmlns:SwGbl', 'urn:swift:snl:ns.SwGbl')
            .att('xmlns:SwSec', 'urn:swift:snl:ns.SwSec');

        // Saa:Revision placed before Saa:Header as per client requirement
        root.ele('Saa:Revision', '2.0.14');

        // SAA Header
        const saaHeader = root.ele('Saa:Header');
        const saaMessage = saaHeader.ele('Saa:Message');
        const currentDateYYMMDD = getCurrentDateYYMMDD();
        const randomEightDigits = generateRandomNumericString(8);
        saaMessage.ele('Saa:SenderReference', `${saaSenderBIC}009$${currentDateYYMMDD}${randomEightDigits}`); // Use 11-char BIC
        saaMessage.ele('Saa:MessageIdentifier', 'pacs.009.001.08'); // Specific to pacs.009
        saaMessage.ele('Saa:Format', 'MX');
        saaMessage.ele('Saa:SubFormat', 'Input');

        const saaSender = saaMessage.ele('Saa:Sender');
        saaSender.ele('Saa:DN', `ou=xxx,o=${saaSenderBIC.substring(0, 8).toLowerCase()},o=swift`);
        const saaSenderFullName = saaSender.ele('Saa:FullName');
        saaSenderFullName.ele('Saa:X1', saaSenderBIC);
        saaSenderFullName.ele('Saa:X2', 'xxx');

        const saaReceiver = saaMessage.ele('Saa:Receiver');
        saaReceiver.ele('Saa:DN', `ou=xxx,o=${saaReceiverBIC.substring(0, 8).toLowerCase()},o=swift`);
        const saaReceiverFullName = saaReceiver.ele('Saa:FullName');
        saaReceiverFullName.ele('Saa:X1', saaReceiverBIC);
        saaReceiverFullName.ele('Saa:X2', 'xxx');

        const saaInterfaceInfo = saaMessage.ele('Saa:InterfaceInfo');
        saaInterfaceInfo.ele('Saa:MessageCreator', 'SwiftPortal');
        saaInterfaceInfo.ele('Saa:MessageContext', 'Live');
        saaInterfaceInfo.ele('Saa:MessageNature', 'Financial');

        const saaNetworkInfo = saaMessage.ele('Saa:NetworkInfo');
        saaNetworkInfo.ele('Saa:Priority', 'Normal');
        saaNetworkInfo.ele('Saa:IsPossibleDuplicate', 'false');
        saaNetworkInfo.ele('Saa:Service', 'swift.finplus!pf'); // Or other relevant service
        const saaSwiftNetInfo = saaNetworkInfo.ele('Saa:SWIFTNetNetworkInfo');
        saaSwiftNetInfo.ele('Saa:RequestType', 'pacs.009.001.08');
        saaSwiftNetInfo.ele('Saa:RequestSubtype', 'swift.cbprplus.02'); // Example, align with CBPR+ if applicable
        saaSwiftNetInfo.ele('Saa:Reference', uniqueIdentifier);
        saaSwiftNetInfo.ele('Saa:IsPossibleDuplicateResponse', 'false');

        saaMessage.ele('Saa:ExpiryDateTime', new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().replace(/[-:T]/g, '').substr(0, 14));

        // SAA Body
        const saaBody = root.ele('Saa:Body');

        // AppHdr (head.001.001.02)
        const appHdr = saaBody.ele('AppHdr', { xmlns: 'urn:iso:std:iso:20022:tech:xsd:head.001.001.02' });
        appHdr.ele('Fr').ele('FIId').ele('FinInstnId').ele('BICFI', saaSenderBIC);
        appHdr.ele('To').ele('FIId').ele('FinInstnId').ele('BICFI', saaReceiverBIC);
        appHdr.ele('BizMsgIdr', messageId);
        appHdr.ele('MsgDefIdr', 'pacs.009.001.08');
        appHdr.ele('BizSvc', 'swift.cbprplus.02'); // Example
        appHdr.ele('CreDt', currentTimestamp);

        // Document (pacs.009.001.08)
        const document = saaBody.ele('Document', { xmlns: 'urn:iso:std:iso:20022:tech:xsd:pacs.009.001.08' });
        const fiToFICdtTrf = document.ele('FIToFICdtTrf');

        // Group Header
        const grpHdr = fiToFICdtTrf.ele('GrpHdr');
        grpHdr.ele('MsgId', messageId); // Or a dedicated group message ID
        grpHdr.ele('CreDtTm', currentTimestamp);
        grpHdr.ele('NbOfTxs', '1');
        grpHdr.ele('SttlmInf').ele('SttlmMtd', 'INDA'); // Example, may need to be derived

        // Credit Transfer Transaction Information
        const cdtTrfTxInf = fiToFICdtTrf.ele('CdtTrfTxInf');

        // Payment Identification (:20: and :21:)
        const pmtId = cdtTrfTxInf.ele('PmtId');
        if (parsedDataToBeConverted.tag20) {
            pmtId.ele('InstrId', parsedDataToBeConverted.tag20);
            pmtId.ele('EndToEndId', parsedDataToBeConverted.tag20); // Often same as InstrId for pacs.009
        } else {
            pmtId.ele('InstrId', 'NOTPROVIDED');
            pmtId.ele('EndToEndId', 'NOTPROVIDED');
        }
        if (parsedDataToBeConverted.tag21) {
            pmtId.ele('TxId', parsedDataToBeConverted.tag21); // Related Reference
        }

        // Interbank Settlement Amount and Date (:32A:)
        if (settlementAmountInfo.amount && settlementAmountInfo.currency) {
            cdtTrfTxInf.ele('IntrBkSttlmAmt', settlementAmountInfo.amount).att('Ccy', settlementAmountInfo.currency);
        }
        if (settlementAmountInfo.date) {
            cdtTrfTxInf.ele('IntrBkSttlmDt', settlementAmountInfo.date);
        }

        // Helper to add Agent (FinancialInstitutionIdentification8)
        const addAgent = (parentElement, agentTypeTag, mtFieldValue) => {
            if (mtFieldValue) {
                const agentInfo = parseAccountInfo(mtFieldValue);
                const agentElement = parentElement.ele(agentTypeTag);
                const finInstnId = agentElement.ele('FinInstnId');
                if (agentInfo.bic) {
                    finInstnId.ele('BICFI', agentInfo.bic);
                } else if (agentInfo.name) {
                    const nmAndAdr = finInstnId.ele('NmAndAdr');
                    nmAndAdr.ele('Nm', agentInfo.name);
                    // Address lines can be added here if parsed by parseAccountInfo and needed
                }
                // Account for agent (e.g., InstgAgtAcct, CdtrAgtAcct)
                if (agentInfo.account && (agentTypeTag === 'InstgAgt' || agentTypeTag === 'InstdAgt' || agentTypeTag === 'CdtrAgt' || agentTypeTag === 'IntrmyAgt1')) {
                    const acctElement = agentElement.ele(`${agentTypeTag}Acct`); // e.g., InstgAgtAcct
                    acctElement.ele('Id').ele('Othr').ele('Id', agentInfo.account);
                }
            }
        };

        // Instructing Agent (Ordering Institution :52A/D:)
        addAgent(cdtTrfTxInf, 'InstgAgt', parsedDataToBeConverted.tag52A || parsedDataToBeConverted.tag52D);

        // Instructed Agent (Sender's Correspondent :53A/B/D:)
        addAgent(cdtTrfTxInf, 'InstdAgt', parsedDataToBeConverted.tag53A || parsedDataToBeConverted.tag53B || parsedDataToBeConverted.tag53D);

        // Intermediary Agent 1 (Receiver's Correspondent :54A/B/D: or Intermediary :56A/C/D:)
        addAgent(cdtTrfTxInf, 'IntrmyAgt1', parsedDataToBeConverted.tag54A || parsedDataToBeConverted.tag54B || parsedDataToBeConverted.tag54D || parsedDataToBeConverted.tag56A || parsedDataToBeConverted.tag56C || parsedDataToBeConverted.tag56D);

        // Creditor Agent (Account With Institution :57A/B/D:)
        addAgent(cdtTrfTxInf, 'CdtrAgt', parsedDataToBeConverted.tag57A || parsedDataToBeConverted.tag57B || parsedDataToBeConverted.tag57D);

        // Creditor (Beneficiary Institution :58A/D:) - In pacs.009, Cdtr is also a Financial Institution
        if (parsedDataToBeConverted.tag58A || parsedDataToBeConverted.tag58D) {
            const creditorInfo = parseAccountInfo(parsedDataToBeConverted.tag58A || parsedDataToBeConverted.tag58D);
            const cdtr = cdtTrfTxInf.ele('Cdtr'); // Note: Cdtr, not CdtrAgt
            const finInstnId = cdtr.ele('FinInstnId');
            if (creditorInfo.bic) {
                finInstnId.ele('BICFI', creditorInfo.bic);
            } else if (creditorInfo.name) {
                const nmAndAdr = finInstnId.ele('NmAndAdr');
                nmAndAdr.ele('Nm', creditorInfo.name);
            }
            if (creditorInfo.account) {
                cdtr.ele('Acct').ele('Id').ele('Othr').ele('Id', creditorInfo.account);
            }
        }

        // Instruction For Next Agent (:72:)
        if (parsedDataToBeConverted.tag72) {
            cdtTrfTxInf.ele('InstrForNxtAgt').ele('InstrInf', parsedDataToBeConverted.tag72);
        }

        const mxXmlString = root.end({ pretty: true });

        return {
            message: mxXmlString,
            uniqueIdentifier: uniqueIdentifierValue,
            convertedFrom: 'MT202',
            convertedTo: 'MX202', // Or 'pacs.009'
            status: 'success',
            error: null
        };

    } catch (error) {
        console.error("Error converting MT202 to MX:", error);
        return {
            message: null,
            uniqueIdentifier: uniqueIdentifierValue,
            convertedFrom: 'MT202',
            convertedTo: 'MX202',
            status: 'failed',
            error: error.message
        }
    }
}
