// import xmlbuilder from "xmlbuilder";
// import xml2js from 'xml2js'; // For parsing raw_xml from DB

// import { pgConnectionConfig } from '../../utilities/pgConnectionConfig.js';

// // Helper function to generate unique identifiers
// const generateUniqueId = () => {
//     return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
// };

// // Helper function to generate current timestamp in ISO format
// const getCurrentTimestamp = () => {
//     return new Date().toISOString();
// };

// // Helper function to get current date in YYYY-MM-DD format
// const getCurrentDate = () => {
//     return new Date().toISOString().split('T')[0];
// };

// // Helper function to get current date in YYMMDD format
// const getCurrentDateYYMMDD = () => {
//     const date = new Date();
//     const year = date.getFullYear().toString().slice(-2);
//     const month = (date.getMonth() + 1).toString().padStart(2, '0');
//     const day = date.getDate().toString().padStart(2, '0');
//     return `${year}${month}${day}`;
// };

// // Helper function to generate a random numeric string of a given length
// const generateRandomNumericString = (length) => {
//     let result = '';
//     const characters = '0123456789';
//     for (let i = 0; i < length; i++) {
//         result += characters.charAt(Math.floor(Math.random() * characters.length));
//     }
//     return result;
// };

// // Helper function to parse MT103 amount field (format: YYMMDDUSDXXX,XX)
// const parseAmountField = (amountField) => {
//     if (!amountField) return { date: null, currency: null, amount: null };
    
//     // Extract date (YYMMDD), currency (3 chars), and amount
//     const match = amountField.match(/^(\d{6})([A-Z]{3})([\d,\.]+)$/);
//     if (!match) return { date: null, currency: null, amount: null };
    
//     const [, dateStr, currency, amountStr] = match;
//     const amount = amountStr.replace(',', '.');
    
//     // Convert YYMMDD to YYYY-MM-DD (assuming 20xx for years)
//     const year = '20' + dateStr.substr(0, 2);
//     const month = dateStr.substr(2, 2);
//     const day = dateStr.substr(4, 2);
//     const date = `${year}-${month}-${day}`;
    
//     return { date, currency, amount };
// };

// // Helper function to parse MT103 currency and amount field (format: USDXXX,XX)
// const parseCurrencyAmountField = (currencyAmountField) => {
//     if (!currencyAmountField) return { currency: null, amount: null };

//     // Extract currency (3 chars) and amount
//     const match = currencyAmountField.match(/^([A-Z]{3})([\d,\.]+)$/);
//     if (!match) return { currency: null, amount: null };

//     const [, currency, amountStr] = match;
//     const amount = amountStr.replace(',', '.');

//     return {currency, amount };
// };

// // Helper function to parse account/BIC information
// const parseAccountInfo = (fieldValue) => {
//     if (!fieldValue) return { account: null, bic: null, name: null, addressLines: [] };
    
//     const lines = fieldValue.split('\n').map(line => line.trim()).filter(line => line);
//     let account = null;
//     let bic = null;
//     const nameAndAddress = [];
    
//     for (let i = 0; i < lines.length; i++) {
//         const line = lines[i];
//         if (line.startsWith('/')) {
//             account = line.substring(1);
//         } else if ((line.length === 8 || line.length === 11) && /^[A-Z0-9]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(line)) {
//             // Basic BIC format check
//             bic = line;
//         } else {
//             nameAndAddress.push(line);
//         }
//     }
    
//     let name = null;
//     const addressLines = [];
//     if (nameAndAddress.length > 0) {
//         name = nameAndAddress[0]; // First line as name
//         for (let i = 1; i < nameAndAddress.length; i++) {
//             addressLines.push(nameAndAddress[i]); // Subsequent lines as address
//         }
//     }

//     return {
//         account,
//         bic,
//         name,
//         addressLines
//     };
// };

// // Helper function to ensure BIC is 11 characters
// const get11CharBIC = (bicCandidate) => {
//     if (!bicCandidate || typeof bicCandidate !== 'string') return 'UNKNOWNBICXXX';
//     const bic = bicCandidate.toUpperCase();
//     if (bic.length === 8) return bic + 'XXX';
//     if (bic.length === 11) return bic;
//     // If it's not 8 or 11, it's likely malformed or a placeholder already
//     // For safety, return a clear placeholder or the original if it's already 11 chars with 'XXX'
//     if (bic.length > 11 && bic.endsWith('XXX')) return bic.substring(0,11);
//     if (bic.length > 8 && bic.endsWith('XXX')) return bic; // e.g. BANKBICXXX
//     return (bic.substring(0,8) + 'XXX').substring(0,11); // Fallback: take first 8, add XXX, ensure 11
// };

// // Helper function to safely get nested properties (copied from mx103ToMtConverter.js)
// const getNestedValue = (obj, path, defaultValue = null) => {
//     try {
//         const value = path.split('.').reduce((acc, part) => {
//             if (!acc) return undefined;
//             const arrayMatch = part.match(/^(.+)\[(\d+)]$/);
//             if (arrayMatch) {
//                 const key = arrayMatch[1];
//                 const index = parseInt(arrayMatch[2], 10);
//                 return acc[key]?.[index];
//             }
//             return acc[part];
//         }, obj);
//         return value !== undefined && value !== null ? value : defaultValue;
//     } catch (e) {
//         console.warn(`Error getting nested value for path "${path}":`, e);
//         return defaultValue;
//     }
// };

// // Helper function to get text content ('_') from an element node (copied from mx103ToMtConverter.js)
// const getTextContent = (obj, path, defaultValue = null) => {
//     const element = getNestedValue(obj, path, null);
//     if (typeof element === 'object' && element !== null && element._ !== undefined) {
//         return element._;
//     }
//     if (typeof element === 'string' || typeof element === 'number') {
//         return String(element);
//     }
//     return defaultValue;
// };

// // Function to fetch original pacs.008 from database
// async function fetchOriginalPacs008FromDb(uetr, instrId) {
//     const dbClient = pgConnectionConfig;
//     if (!dbClient) {
//         console.warn('Database client not available for fetching original pacs.008.');
//         return null;
//     }

//     let queryText = '';
//     const queryParams = [];

//     if (uetr) {
//         queryText = 'SELECT raw_xml FROM pacs008_messages WHERE uetr = $1 LIMIT 1;';
//         queryParams.push(uetr);
//     } else if (instrId) {
//         queryText = 'SELECT raw_xml FROM pacs008_messages WHERE instr_id = $1 LIMIT 1;';
//         queryParams.push(instrId);
//     } else {
//         return null; // Not enough info to query
//     }

//     try {
//         const result = await dbClient.query(queryText, queryParams);
//         if (result.rows.length > 0 && result.rows[0].raw_xml) {
//             console.log(`Original pacs.008 found in DB for UETR/InstrId: ${uetr || instrId}`);
//             return result.rows[0].raw_xml;
//         }
//         return null;
//     } catch (dbError) {
//         console.error('Error fetching original pacs.008 from database:', dbError.stack);
//         return null;
//     }
// }

// // Function to convert MT103 message to MX pacs.008 format
// export const mt103ToMxConverter = async (mt103Message) => { // Made async
//     let uniqueIdentifierValue = 'PENDING_ID_MT103'; // Placeholder for uniqueId in case of early failure

//     try {
//         const parsedDataToBeConverted = {};
//         // Extract header blocks 1, 2, and 3
//         const headerBlock1Match = mt103Message.match(/\{1:(.*?)\}/);
//         const headerBlock2Match = mt103Message.match(/\{2:(.*?)\}/);
//         const headerBlock3Match = mt103Message.match(/\{3:(.*?)\}/);

//         if (headerBlock1Match) {
//             parsedDataToBeConverted.tagHeaderBlock1 = headerBlock1Match[1];
//         }
//         if (headerBlock2Match) {
//             parsedDataToBeConverted.tagHeaderBlock2 = headerBlock2Match[1];
//         }
//         if (headerBlock3Match) {
//             // Store the raw content of block 3 including its own braces e.g. {103:SLR}
//             parsedDataToBeConverted.tagHeaderBlock3 = headerBlock3Match[1];
//         }

//         // Extract body block (block 4)
//         // Ensure regex correctly captures up to the closing brace of block 4, which is `-\}`
//         const block4Match = mt103Message.match(/\{4:([\s\S]*?)\n-\}/s);
//         if (!block4Match) {
//             throw new Error("Block 4 not found or not properly terminated in MT103 message");
//         }

//         const block4 = block4Match[1].trim(); // Trim to remove leading/trailing newlines from capture
//         // Regex to find fields: start with newline, then colon, tag, colon, value, until next field or end of block
//         const fieldRegex = /\n:(\d{2}[A-Z]?):([\s\S]*?)(?=\n:\d{2}[A-Z]?:|$)/g;
//         const messageFields = [];

//         let match;
//         // Prepend newline to block4 to ensure the regex can match the first field
//         while ((match = fieldRegex.exec('\n' + block4)) !== null) {
//             messageFields.push({
//                 tag: match[1],
//                 value: match[2].trim() // Trim value of each field
//             });
//         }
        
//         // Map the fields 
//         messageFields.forEach(field => {
//             // For most tags, direct assignment is fine.
//             // For tags that can appear multiple times and should be collected (e.g., :71F:),
//             // you might need special handling here or later during XML construction.
//             // For now, assuming single occurrence for newly added tags.
//             parsedDataToBeConverted[`tag${field.tag}`] = field.value;
//             // Example: if (field.tag === '71F') { /* handle multiple :71F: */ }
//             // else { parsedDataToBeConverted[`tag${field.tag}`] = field.value; }
//         });

//         // --- Attempt to fetch original MX from database ---
//         let originalMxRawXml = null;
//         const uetrFromBlock3 = parsedDataToBeConverted.tagHeaderBlock3?.match(/\{121:([a-f0-9-]+)\}/i)?.[1];
//         const instrIdFromTag20 = parsedDataToBeConverted.tag20;

//         if (uetrFromBlock3) {
//             originalMxRawXml = await fetchOriginalPacs008FromDb(uetrFromBlock3, null);
//         }
//         if (!originalMxRawXml && instrIdFromTag20) {
//             originalMxRawXml = await fetchOriginalPacs008FromDb(null, instrIdFromTag20);
//         }

//         if (originalMxRawXml) {
//             console.log("Rehydrating MX from stored raw_xml.");
//             // If original raw_xml is found, we can return it directly or re-parse and rebuild if needed for consistency.
//             // For simplicity and full fidelity, returning the stored raw_xml is often sufficient.
//             // However, to ensure it's part of the "conversion" flow and to extract a uniqueIdentifier:
//             const parser = new xml2js.Parser({ explicitArray: false, tagNameProcessors: [xml2js.processors.stripPrefix], attrNameProcessors: [xml2js.processors.stripPrefix] });
//             const parsedOriginalMx = await parser.parseStringPromise(originalMxRawXml);

//             const originalDoc = getNestedValue(parsedOriginalMx, 'DataPDU.Body.Document.FIToFICstmrCdtTrf');
//             if (originalDoc) {
//                 const originalPaymentInfo = getNestedValue(originalDoc, 'CdtTrfTxInf');
//                 const debtorAcctIban = getTextContent(originalPaymentInfo, 'DbtrAcct.Id.IBAN');
//                 const debtorAcctOthr = getTextContent(originalPaymentInfo, 'DbtrAcct.Id.Othr.Id');
//                 uniqueIdentifierValue = debtorAcctIban || debtorAcctOthr || getTextContent(originalPaymentInfo, 'PmtId.InstrId') || generateUniqueId();
//             }

//             return { // Return the rehydrated message
//                 message: originalMxRawXml, // Or rebuild with xmlbuilder if strict re-parsing/validation is needed
//                 uniqueIdentifier: uniqueIdentifierValue,
//                 convertedFrom: 'MT103',
//                 convertedTo: 'MX103',
//                 status: 'success',
//                 error: null
//             };
//         }
//         // --- End of DB fetch attempt. If originalMxRawXml is null, proceed with MT->MX conversion ---

//         // --- XML Building Starts Here ---
//         const uniqueIdentifier = generateUniqueId();
//         // Set uniqueIdentifierValue based on the account from tag50K or tag50F,
//         // falling back to the generated uniqueId. This aligns with the user's request
//         // and the comment at the end of the file regarding the preferred source for this identifier.
//         let primaryIdentifier = null;
//         if (parsedDataToBeConverted.tag50K) {
//             const debtorInfo = parseAccountInfo(parsedDataToBeConverted.tag50K);
//             if (debtorInfo && debtorInfo.account) {
//                 primaryIdentifier = debtorInfo.account;
//             }
//         }
//         if (!primaryIdentifier && parsedDataToBeConverted.tag50F) {
//             const debtorInfo = parseAccountInfo(parsedDataToBeConverted.tag50F);
//             if (debtorInfo && debtorInfo.account) {
//                 primaryIdentifier = debtorInfo.account;
//             }
//         }
//         uniqueIdentifierValue = primaryIdentifier || uniqueIdentifier;

//         // Ensure BizMsgIdr and MsgId use tag20, or 'NOTPROVIDED' if tag20 is missing/empty
//         const messageId = parsedDataToBeConverted.tag20 || 'NOTPROVIDED';
//         const currentTimestamp = getCurrentTimestamp();

//         // Extract and prepare BICs for SAA Header and AppHdr
//         const rawSenderBICFromHeader = parsedDataToBeConverted.tagHeaderBlock1?.substr(3, 11);
//         const rawReceiverBICFromHeader = parsedDataToBeConverted.tagHeaderBlock2?.substr(4, 11);

//         const saaSenderBIC = get11CharBIC(rawSenderBICFromHeader);
//         const saaReceiverBIC = get11CharBIC(rawReceiverBICFromHeader);

//         // Parse amounts
//         const settlementAmountInfo = parseAmountField(parsedDataToBeConverted.tag32A);
//          const instructedAmountInfo = parsedDataToBeConverted.tag33B ? parseCurrencyAmountField(parsedDataToBeConverted.tag33B) : null;

//         // Build SAA Envelope
//         const root = xmlbuilder.create('Saa:DataPDU', { version: '1.0', encoding: 'UTF-8' })
//             .att('xmlns:Saa', 'urn:swift:saa:xsd:saa.2.0')
//             .att('xmlns:Sw', 'urn:swift:snl:ns.Sw')
//             .att('xmlns:SwInt', 'urn:swift:snl:ns.SwInt')
//             .att('xmlns:SwGbl', 'urn:swift:snl:ns.SwGbl')
//             .att('xmlns:SwSec', 'urn:swift:snl:ns.SwSec');

//         const saaHeader = root.ele('Saa:Header');
//         saaHeader.ele('Saa:Revision', '2.0.14'); // Correctly placed as first child of Saa:Header
//         const saaMessage = saaHeader.ele('Saa:Message');
//         const currentDateYYMMDD = getCurrentDateYYMMDD();
//         const randomEightDigits = generateRandomNumericString(8);
//         saaMessage.ele('Saa:SenderReference', `${saaSenderBIC}008$${currentDateYYMMDD}${randomEightDigits}`);
//         saaMessage.ele('Saa:MessageIdentifier', 'pacs.008.001.08');
//         saaMessage.ele('Saa:Format', 'MX');
//         saaMessage.ele('Saa:SubFormat', 'Input');

//         const saaSender = saaMessage.ele('Saa:Sender');
//         saaSender.ele('Saa:DN', `ou=xxx,o=${saaSenderBIC.toLowerCase().substring(0,8)},o=swift`); // Use 8 char BIC for DN
//         const senderFullName = saaSender.ele('Saa:FullName');
//         senderFullName.ele('Saa:X1', saaSenderBIC);
//         senderFullName.ele('Saa:X2', 'xxx'); // CONFIGURABLE

//         const saaReceiver = saaMessage.ele('Saa:Receiver');
//         saaReceiver.ele('Saa:DN', `ou=xxx,o=${saaReceiverBIC.toLowerCase().substring(0,8)},o=swift`); // Use 8 char BIC for DN
//         const receiverFullName = saaReceiver.ele('Saa:FullName');
//         receiverFullName.ele('Saa:X1', saaReceiverBIC);
//         receiverFullName.ele('Saa:X2', 'xxx'); // CONFIGURABLE

//         const saaInterfaceInfo = saaMessage.ele('Saa:InterfaceInfo');
//         saaInterfaceInfo.ele('Saa:MessageCreator', 'SwiftPortal'); // CONFIGURABLE
//         saaInterfaceInfo.ele('Saa:MessageContext', 'Live'); // CONFIGURABLE
//         saaInterfaceInfo.ele('Saa:MessageNature', 'Financial');

//         const saaNetworkInfo = saaMessage.ele('Saa:NetworkInfo');
//         saaNetworkInfo.ele('Saa:Priority', 'Normal'); // CONFIGURABLE
//         saaNetworkInfo.ele('Saa:IsPossibleDuplicate', 'false');
//         saaNetworkInfo.ele('Saa:Service', 'swift.finplus!pf'); // CONFIGURABLE
//         const swiftNetInfo = saaNetworkInfo.ele('Saa:SWIFTNetNetworkInfo');
//         swiftNetInfo.ele('Saa:RequestType', 'pacs.008.001.08');
//         swiftNetInfo.ele('Saa:RequestSubtype', 'swift.cbprplus.02'); // CONFIGURABLE
//         swiftNetInfo.ele('Saa:Reference', uniqueIdentifier);
//         swiftNetInfo.ele('Saa:IsPossibleDuplicateResponse', 'false');
//         saaMessage.ele('Saa:ExpiryDateTime', new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().replace(/[-:T]/g, '').substr(0, 14));

//         // SAA Body
//         const saaBody = root.ele('Saa:Body');

//         // AppHdr
//         const appHdr = saaBody.ele('AppHdr', { xmlns: 'urn:iso:std:iso:20022:tech:xsd:head.001.001.02' });
//         appHdr.ele('Fr').ele('FIId').ele('FinInstnId').ele('BICFI', saaSenderBIC);
//         appHdr.ele('To').ele('FIId').ele('FinInstnId').ele('BICFI', saaReceiverBIC);
//         appHdr.ele('BizMsgIdr', messageId);
//         appHdr.ele('MsgDefIdr', 'pacs.008.001.08');
//         appHdr.ele('BizSvc', 'swift.cbprplus.02'); // CONFIGURABLE
//         appHdr.ele('CreDt', currentTimestamp);

//         // Supplementary Data for original MT headers
//         const splmtryDataAppHdr = appHdr.ele('SplmtryData');
//         splmtryDataAppHdr.ele('PlcAndNm', 'MT_HEADER_METADATA');
//         const envlpAppHdr = splmtryDataAppHdr.ele('Envlp');
//         const cntsAppHdr = envlpAppHdr.ele('Cnts');
//         if (parsedDataToBeConverted.tagHeaderBlock1) {
//             const item1 = cntsAppHdr.ele('Item');
//             item1.ele('Tp', 'OriginalBlock1');
//             item1.ele('Val', parsedDataToBeConverted.tagHeaderBlock1);
//             // Store original session and sequence
//             const session = parsedDataToBeConverted.tagHeaderBlock1.substr(14, 4);
//             const sequence = parsedDataToBeConverted.tagHeaderBlock1.substr(18, 6);
//             if (session.match(/^\d{4}$/)) {
//                 const itemSession = cntsAppHdr.ele('Item');
//                 itemSession.ele('Tp', 'OriginalSession');
//                 itemSession.ele('Val', session);
//             }
//             if (sequence.match(/^\d{6}$/)) {
//                 const itemSequence = cntsAppHdr.ele('Item');
//                 itemSequence.ele('Tp', 'OriginalSequence');
//                 itemSequence.ele('Val', sequence);
//             }
//         }
//         if (parsedDataToBeConverted.tagHeaderBlock2) {
//             const item2 = cntsAppHdr.ele('Item');
//             item2.ele('Tp', 'OriginalBlock2');
//             item2.ele('Val', parsedDataToBeConverted.tagHeaderBlock2);
//         }
//         if (parsedDataToBeConverted.tagHeaderBlock3) {
//             const item3 = cntsAppHdr.ele('Item');
//             item3.ele('Tp', 'OriginalBlock3');
//             item3.ele('Val', parsedDataToBeConverted.tagHeaderBlock3);
//         }


//         // Document (pacs.008.001.08)
//         const document = saaBody.ele('Document', { xmlns: 'urn:iso:std:iso:20022:tech:xsd:pacs.008.001.08' });
//         const fiToFICstmrCdtTrf = document.ele('FIToFICstmrCdtTrf');

//         // Group Header
//         const grpHdr = fiToFICstmrCdtTrf.ele('GrpHdr');
//         grpHdr.ele('MsgId', messageId);
//         grpHdr.ele('CreDtTm', currentTimestamp);
//         grpHdr.ele('NbOfTxs', '1');
//         const sttlmInf = grpHdr.ele('SttlmInf');
//         sttlmInf.ele('SttlmMtd', 'INDA'); // CRITICAL REVIEW: 'INDA' is a default. This should be derived or configurable.

//         // Credit Transfer Transaction Information
//         const cdtTrfTxInf = fiToFICstmrCdtTrf.ele('CdtTrfTxInf');

//         // Payment Identification (:20:)
//         const pmtId = cdtTrfTxInf.ele('PmtId');
//         if (parsedDataToBeConverted.tag20) {
//             pmtId.ele('InstrId', parsedDataToBeConverted.tag20);
//             pmtId.ele('EndToEndId', parsedDataToBeConverted.tag20); // Often same as InstrId
//         } else {
//             pmtId.ele('InstrId', 'NOTPROVIDED');
//             pmtId.ele('EndToEndId', 'NOTPROVIDED');
//         }
        
//         // Payment Type Information (:23B:, :23E:, :26T:)
//         const pmtTpInf = cdtTrfTxInf.ele('PmtTpInf'); // Create PmtTpInf once
//         if (parsedDataToBeConverted.tag23B) {
//             pmtTpInf.ele('SvcLvl').ele('Prtry', parsedDataToBeConverted.tag23B);
//         }
//         if (parsedDataToBeConverted.tag23E) {
//             // Assuming :23E: maps to LocalInstrument Proprietary code
//             pmtTpInf.ele('LclInstrm').ele('Prtry', parsedDataToBeConverted.tag23E);
//         }
//         if (parsedDataToBeConverted.tag26T) {
//             // Assuming :26T: maps to CategoryPurpose Proprietary code
//             // If it's a standard code, use .ele('Cd', ...)
//             pmtTpInf.ele('CtgyPurp').ele('Prtry', parsedDataToBeConverted.tag26T);
//         }
        
//         // Interbank Settlement Amount and Date (:32A:)
//         if (settlementAmountInfo.amount && settlementAmountInfo.currency) {
//             cdtTrfTxInf.ele('IntrBkSttlmAmt', settlementAmountInfo.amount).att('Ccy', settlementAmountInfo.currency);
//         }
//         if (settlementAmountInfo.date) {
//             cdtTrfTxInf.ele('IntrBkSttlmDt', settlementAmountInfo.date);
//         }

//         // Instructed Amount (:33B:)
//         if (instructedAmountInfo && instructedAmountInfo.amount && instructedAmountInfo.currency) {
//             cdtTrfTxInf.ele('InstdAmt', instructedAmountInfo.amount).att('Ccy', instructedAmountInfo.currency);
//         }

//         // Charges Information (:71A:, :71F:)
//         if (parsedDataToBeConverted.tag71A) {
//             let chargeBearerCode = '';
//             const tag71AValue = parsedDataToBeConverted.tag71A.toUpperCase(); // Normalize to uppercase for robust comparison
//             if (tag71AValue === 'SHA') {
//                 chargeBearerCode = 'SHAR';
//             } else if (tag71AValue === 'OUR') {
//                 chargeBearerCode = 'DEBT';
//             } else if (tag71AValue === 'BEN') {
//                 chargeBearerCode = 'CRED';
//             }
//             // Only add the ChrgBr element if a valid mapping was found.
//             if (chargeBearerCode) {
//                 cdtTrfTxInf.ele('ChrgBr', chargeBearerCode);
//             }
//         }
//         if (parsedDataToBeConverted.tag71F) {
//             const chargesInfo = parseAmountField(`000000${parsedDataToBeConverted.tag71F}`); // Dummy date for parser
//             if (chargesInfo.amount && chargesInfo.currency) {
//                 cdtTrfTxInf.ele('ChrgsInf').ele('Amt', chargesInfo.amount).att('Ccy', chargesInfo.currency);
//             }
//         }

//         // Helper to add Agent
//         const addAgent = (parentElement, agentTypeTag, mtFieldValue) => {
//             if (mtFieldValue) {
//                 const agentInfo = parseAccountInfo(mtFieldValue);
//                 if (agentInfo.bic || agentInfo.name) { // Only create agent element if BIC or Name is present
//                     const agentElement = parentElement.ele(agentTypeTag);
//                     const finInstnId = agentElement.ele('FinInstnId');
//                     if (agentInfo.bic) {
//                         finInstnId.ele('BICFI', get11CharBIC(agentInfo.bic));
//                     } else if (agentInfo.name) { // Must be name if no BIC
//                         const nmAndAdr = finInstnId.ele('NmAndAdr');
//                         nmAndAdr.ele('Nm', agentInfo.name); // First line of nameAndAddress
//                         agentInfo.addressLines.forEach(line => {
//                             if(line.trim()) nmAndAdr.ele('AdrLine', line.trim());
//                         });
//                     }

//                     // Agent Account (e.g., DbtrAgtAcct, CdtrAgtAcct, IntrmyAgt1Acct)
//                     if (agentInfo.account && (agentTypeTag === 'DbtrAgt' || agentTypeTag === 'CdtrAgt' || agentTypeTag === 'IntrmyAgt1' || agentTypeTag === 'InstgAgt' || agentTypeTag === 'InstdAgt')) {
//                         const acctElement = agentElement.ele(`${agentTypeTag}Acct`);
//                         acctElement.ele('Id').ele('Othr').ele('Id', agentInfo.account);
//                     }
//                 }
//             }
//         };
        
//         // Instructing Agent (:53A/B/D: - Sender's Correspondent)
//         addAgent(cdtTrfTxInf, 'InstgAgt', parsedDataToBeConverted.tag53A || parsedDataToBeConverted.tag53B || parsedDataToBeConverted.tag53D);

//         // Instructed Agent (Receiver of MT103 - from Header Block 2)
//         if (saaReceiverBIC && saaReceiverBIC !== 'UNKNOWNBICXXX') {
//             const instdAgt = cdtTrfTxInf.ele('InstdAgt');
//             instdAgt.ele('FinInstnId').ele('BICFI', saaReceiverBIC);
//         }
        
//         // Intermediary Agent 1 (:56A/C/D:)
//         addAgent(cdtTrfTxInf, 'IntrmyAgt1', parsedDataToBeConverted.tag56A || parsedDataToBeConverted.tag56C || parsedDataToBeConverted.tag56D);
//         // Note: If MT103 has :54X: (Receiver's Correspondent), it could be IntrmyAgt2 or related to CdtrAgt.
//         // The current parser doesn't explicitly handle :54X: for this example.

//         // Debtor (:50K: or :50F:)
//         if (parsedDataToBeConverted.tag50K || parsedDataToBeConverted.tag50F) {
//             const debtorDetails = parseAccountInfo(parsedDataToBeConverted.tag50K || parsedDataToBeConverted.tag50F);
//             const dbtr = cdtTrfTxInf.ele('Dbtr');
//             if (debtorDetails.name) {
//                 dbtr.ele('Nm', debtorDetails.name); // First line of nameAndAddress
//                 if (debtorDetails.addressLines.length > 0) {
//                     const pstlAdr = dbtr.ele('PstlAdr');
//                     debtorDetails.addressLines.forEach(line => {
//                        if(line.trim()) pstlAdr.ele('AdrLine', line.trim());
//                     });
//                 }
//             }
//             if (debtorDetails.account) {
//                 const acct = dbtr.ele('Acct').ele('Id');
//                 if (debtorDetails.account.match(/^[A-Z]{2}\d{2}/)) { // Basic IBAN check
//                     acct.ele('IBAN', debtorDetails.account);
//                 } else {
//                     acct.ele('Othr').ele('Id', debtorDetails.account);
//                 }
//             }
//         }
        
//         // Debtor Agent (:52A/D: - Ordering Institution)
//         addAgent(cdtTrfTxInf, 'DbtrAgt', parsedDataToBeConverted.tag52A || parsedDataToBeConverted.tag52D);
//         // If :52X: is not present, DbtrAgt could be the sender of the MT103 (saaSenderBIC).
//         // This logic can be added if required:
//         // else if (!parsedDataToBeConverted.tag52A && !parsedDataToBeConverted.tag52D && saaSenderBIC !== 'UNKNOWNBICXXX') {
//         //    const dbtrAgt = cdtTrfTxInf.ele('DbtrAgt');
//         //    dbtrAgt.ele('FinInstnId').ele('BICFI', saaSenderBIC);
//         // }

//         // Creditor (:59: or :59A:)
//         if (parsedDataToBeConverted.tag59 || parsedDataToBeConverted.tag59A) {
//             const creditorDetails = parseAccountInfo(parsedDataToBeConverted.tag59 || parsedDataToBeConverted.tag59A);
//             const cdtr = cdtTrfTxInf.ele('Cdtr');
//             if (creditorDetails.name) {
//                 cdtr.ele('Nm', creditorDetails.name); // First line of nameAndAddress
//                 if (creditorDetails.addressLines.length > 0) {
//                     const pstlAdr = cdtr.ele('PstlAdr');
//                     creditorDetails.addressLines.forEach(line => {
//                         if(line.trim()) pstlAdr.ele('AdrLine', line.trim());
//                     });
//                 }
//             }
//             if (creditorDetails.account) {
//                 const acct = cdtr.ele('Acct').ele('Id');
//                 if (creditorDetails.account.match(/^[A-Z]{2}\d{2}/)) { // Basic IBAN check
//                     acct.ele('IBAN', creditorDetails.account);
//                 } else {
//                     acct.ele('Othr').ele('Id', creditorDetails.account);
//                 }
//             }
//         }

//         // Creditor Agent (:57A/B/D: - Account With Institution)
//         addAgent(cdtTrfTxInf, 'CdtrAgt', parsedDataToBeConverted.tag57A || parsedDataToBeConverted.tag57B || parsedDataToBeConverted.tag57D);

//         // Remittance Information (:70:)
//         if (parsedDataToBeConverted.tag70) {
//             cdtTrfTxInf.ele('RmtInf').ele('Ustrd', parsedDataToBeConverted.tag70);
//         }

//         // Instruction For Creditor Agent (:72: - Sender to Receiver Information)
//         if (parsedDataToBeConverted.tag72) {
//             // MT72 can contain multiple lines. pacs.008 InstrForCdtrAgt/InstrInf is usually single or few lines.
//             // Consider how to best map multi-line :72:. For now, join with space.
//             const instrInf = parsedDataToBeConverted.tag72.split('\n').map(s => s.trim()).join(' ');
//             cdtTrfTxInf.ele('InstrForCdtrAgt').ele('InstrInf', instrInf);
//         }

//         const mxXmlString = root.end({ pretty: true });
        
//         return {
//             message: mxXmlString,
//             uniqueIdentifier: uniqueIdentifierValue,
//             convertedFrom: 'MT103',
//             convertedTo: 'MX103', // Or 'pacs.008'
//             status: 'success',
//             error: null
//         };

//     } catch (error) {
//         console.error(`Failed to convert MT103 to MX pacs.008: ${error.message}`, error.stack);
//         return {
//             message: null,
//             uniqueIdentifier: uniqueIdentifierValue,
//             convertedFrom: 'MT103',
//             convertedTo: 'MX103',
//             status: 'failed',
//             error: error.message
//         };
//     }
// };

// // ...existing code...


// // Parse MX XML and extract requested fields
// // Uncomment this function in your file
// // ... all your existing code ...

// // At the bottom of mt103ToMxConverter.js
// export async function parseMxDetails(mxXml) {
//     if (!mxXml) return null;
    
//     const parser = new xml2js.Parser({
//         explicitArray: false,
//         tagNameProcessors: [xml2js.processors.stripPrefix],
//         attrNameProcessors: [xml2js.processors.stripPrefix]
//     });

//     const parsed = await parser.parseStringPromise(mxXml);
//     const appHdr = getNestedValue(parsed, 'DataPDU.Body.AppHdr') || getNestedValue(parsed, 'AppHdr') || {};
//     const doc = getNestedValue(parsed, 'DataPDU.Body.Document.FIToFICstmrCdtTrf') || getNestedValue(parsed, 'Document.FIToFICstmrCdtTrf') || {};
//     const grp = getNestedValue(doc, 'GrpHdr') || {};
//     const tx = getNestedValue(doc, 'CdtTrfTxInf') || {};
//     const firstTx = Array.isArray(tx) ? tx[0] : tx;

//     const amountNode = firstTx?.InstdAmt || firstTx?.IntrBkSttlmAmt;
//     const amount = amountNode && typeof amountNode === 'object' && amountNode._ ? amountNode._ : amountNode;
//     const currency = amountNode && typeof amountNode === 'object' && amountNode.$ ? amountNode.$.Ccy : undefined;

//     return {
//         messageId: getTextContent(grp, 'MsgId') || getTextContent(appHdr, 'BizMsgIdr') || null,
//         instructionId: getTextContent(firstTx, 'PmtId.InstrId') || null,
//         endToEndId: getTextContent(firstTx, 'PmtId.EndToEndId') || null,
//         amount: amount ?? null,
//         currency: currency ?? null,
//         debtorName: getTextContent(firstTx, 'Dbtr.Nm') || null,
//         debtorAccount: getTextContent(firstTx, 'DbtrAcct.Id.IBAN') || getTextContent(firstTx, 'DbtrAcct.Id.Othr.Id') || null,
//         creditorName: getTextContent(firstTx, 'Cdtr.Nm') || null,
//         creditorAccount: getTextContent(firstTx, 'CdtrAcct.Id.IBAN') || getTextContent(firstTx, 'CdtrAcct.Id.Othr.Id') || null,
//         bicSender: getTextContent(appHdr, 'Fr.FIId.FinInstnId.BICFI') || null,
//         bicReceiver: getTextContent(appHdr, 'To.FIId.FinInstnId.BICFI') || null,
//         purposeCode: getTextContent(firstTx, 'PmtTpInf.CtgyPurp.Prtry') || getTextContent(firstTx, 'PmtTpInf.CtgyPurp.Cd') || null,
//         transactionStatus: getTextContent(firstTx, 'TxSts') || getTextContent(firstTx, 'Sts') || null,
//         settlementDate: getTextContent(firstTx, 'IntrBkSttlmDt') || getTextContent(firstTx, 'SttlmInf.SttlmDt') || null,
//         rawParsed: parsed
//     };
// } // <-- Function ends here




import xmlbuilder from "xmlbuilder";
import xml2js from "xml2js"; // For parsing raw_xml from DB
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import { pgConnectionConfig } from "../../utilities/pgConnectionConfig.js";

// ES module __dirname shim
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
    return new Date().toISOString().split("T")[0];
};

// Helper function to get current date in YYMMDD format
const getCurrentDateYYMMDD = () => {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const day = date.getDate().toString().padStart(2, "0");
    return `${year}${month}${day}`;
};

// Helper function to generate a random numeric string of a given length
const generateRandomNumericString = (length) => {
    let result = "";
    const characters = "0123456789";
    for (let i = 0; i < length; i++) {
        result += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    return result;
};

// Helper function to parse MT103 amount field (format: YYMMDDUSDXXX,XX)
const parseAmountField = (amountField) => {
    if (!amountField) return { date: null, currency: null, amount: null };

    // Extract date (YYMMDD), currency (3 chars), and amount
    const match = amountField.match(/^(\d{6})([A-Z]{3})([\d,\.]+)$/);
    if (!match) return { date: null, currency: null, amount: null };

    const [, dateStr, currency, amountStr] = match;
    const amount = amountStr.replace(",", ".");

    // Convert YYMMDD to YYYY-MM-DD (assuming 20xx for years)
    const year = "20" + dateStr.substr(0, 2);
    const month = dateStr.substr(2, 2);
    const day = dateStr.substr(4, 2);
    const date = `${year}-${month}-${day}`;

    return { date, currency, amount };
};

// Helper function to parse MT103 currency and amount field (format: USDXXX,XX)
const parseCurrencyAmountField = (currencyAmountField) => {
    if (!currencyAmountField) return { currency: null, amount: null };

    // Extract currency (3 chars) and amount
    const match = currencyAmountField.match(/^([A-Z]{3})([\d,\.]+)$/);
    if (!match) return { currency: null, amount: null };

    const [, currency, amountStr] = match;
    const amount = amountStr.replace(",", ".");

    return { currency, amount };
};

// Helper function to parse account/BIC information
const parseAccountInfo = (fieldValue) => {
    if (!fieldValue) return { account: null, bic: null, name: null, addressLines: [] };

    const lines = fieldValue
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line);
    let account = null;
    let bic = null;
    const nameAndAddress = [];

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.startsWith("/")) {
            account = line.substring(1);
        } else if (
            (line.length === 8 || line.length === 11) &&
            /^[A-Z0-9]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(line)
        ) {
            // Basic BIC format check
            bic = line;
        } else {
            nameAndAddress.push(line);
        }
    }

    let name = null;
    const addressLines = [];
    if (nameAndAddress.length > 0) {
        name = nameAndAddress[0]; // First line as name
        for (let i = 1; i < nameAndAddress.length; i++) {
            addressLines.push(nameAndAddress[i]); // Subsequent lines as address
        }
    }

    return {
        account,
        bic,
        name,
        addressLines,
    };
};

// Helper function to ensure BIC is 11 characters
const get11CharBIC = (bicCandidate) => {
    if (!bicCandidate || typeof bicCandidate !== "string") return "UNKNOWNBICXXX";
    const bic = bicCandidate.toUpperCase();
    if (bic.length === 8) return bic + "XXX";
    if (bic.length === 11) return bic;
    // If it's not 8 or 11, it's likely malformed or a placeholder already
    // For safety, return a clear placeholder or the original if it's already 11 chars with 'XXX'
    if (bic.length > 11 && bic.endsWith("XXX")) return bic.substring(0, 11);
    if (bic.length > 8 && bic.endsWith("XXX")) return bic; // e.g. BANKBICXXX
    return (bic.substring(0, 8) + "XXX").substring(0, 11); // Fallback: take first 8, add XXX, ensure 11
};

// Helper function to safely get nested properties (copied from mx103ToMtConverter.js)
const getNestedValue = (obj, path, defaultValue = null) => {
    try {
        const value = path.split(".").reduce((acc, part) => {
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

// Helper function to get text content ('_') from an element node (copied from mx103ToMtConverter.js)
const getTextContent = (obj, path, defaultValue = null) => {
    const element = getNestedValue(obj, path, null);
    if (typeof element === "object" && element !== null && element._ !== undefined) {
        return element._;
    }
    if (typeof element === "string" || typeof element === "number") {
        return String(element);
    }
    return defaultValue;
};

// Function to fetch original pacs.008 from database
async function fetchOriginalPacs008FromDb(uetr, instrId) {
    const dbClient = pgConnectionConfig;
    if (!dbClient) {
        console.warn("Database client not available for fetching original pacs.008.");
        return null;
    }

    let queryText = "";
    const queryParams = [];

    if (uetr) {
        queryText = "SELECT raw_xml FROM pacs008_messages WHERE uetr = $1 LIMIT 1;";
        queryParams.push(uetr);
    } else if (instrId) {
        queryText = "SELECT raw_xml FROM pacs008_messages WHERE instr_id = $1 LIMIT 1;";
        queryParams.push(instrId);
    } else {
        return null; // Not enough info to query
    }

    try {
        const result = await dbClient.query(queryText, queryParams);
        if (result.rows.length > 0 && result.rows[0].raw_xml) {
            console.log(`Original pacs.008 found in DB for UETR/InstrId: ${uetr || instrId}`);
            return result.rows[0].raw_xml;
        }
        return null;
    } catch (dbError) {
        console.error("Error fetching original pacs.008 from database:", dbError.stack);
        return null;
    }
}

// Function to convert MT103 message to MX pacs.008 format
export const mt103ToMxConverter = async (mt103Message) => {
    let uniqueIdentifierValue = "PENDING_ID_MT103"; // Placeholder for uniqueId in case of early failure

    try {
        const parsedDataToBeConverted = {};
        // Extract header blocks 1, 2, and 3
        const headerBlock1Match = mt103Message.match(/\{1:(.*?)\}/);
        const headerBlock2Match = mt103Message.match(/\{2:(.*?)\}/);
        const headerBlock3Match = mt103Message.match(/\{3:(.*?)\}/);

        if (headerBlock1Match) {
            parsedDataToBeConverted.tagHeaderBlock1 = headerBlock1Match[1];
        }
        if (headerBlock2Match) {
            parsedDataToBeConverted.tagHeaderBlock2 = headerBlock2Match[1];
        }
        if (headerBlock3Match) {
            // Store the raw content of block 3 including its own braces e.g. {103:SLR}
            parsedDataToBeConverted.tagHeaderBlock3 = headerBlock3Match[1];
        }

        // Extract body block (block 4)
        const block4Match = mt103Message.match(/\{4:([\s\S]*?)\n-\}/s);
        if (!block4Match) {
            throw new Error("Block 4 not found or not properly terminated in MT103 message");
        }

        const block4 = block4Match[1].trim();
        const fieldRegex = /\n:(\d{2}[A-Z]?):([\s\S]*?)(?=\n:\d{2}[A-Z]?:|$)/g;
        const messageFields = [];

        let match;
        while ((match = fieldRegex.exec("\n" + block4)) !== null) {
            messageFields.push({
                tag: match[1],
                value: match[2].trim(),
            });
        }

        messageFields.forEach((field) => {
            parsedDataToBeConverted[`tag${field.tag}`] = field.value;
        });

        // --- Attempt to fetch original MX from database ---
        let originalMxRawXml = null;
        const uetrFromBlock3 =
            parsedDataToBeConverted.tagHeaderBlock3?.match(/\{121:([a-f0-9-]+)\}/i)?.[1];
        const instrIdFromTag20 = parsedDataToBeConverted.tag20;

        if (uetrFromBlock3) {
            originalMxRawXml = await fetchOriginalPacs008FromDb(uetrFromBlock3, null);
        }
        if (!originalMxRawXml && instrIdFromTag20) {
            originalMxRawXml = await fetchOriginalPacs008FromDb(null, instrIdFromTag20);
        }

        if (originalMxRawXml) {
            console.log("Rehydrating MX from stored raw_xml.");
            const parser = new xml2js.Parser({
                explicitArray: false,
                tagNameProcessors: [xml2js.processors.stripPrefix],
                attrNameProcessors: [xml2js.processors.stripPrefix],
            });
            const parsedOriginalMx = await parser.parseStringPromise(originalMxRawXml);

            const originalDoc = getNestedValue(
                parsedOriginalMx,
                "DataPDU.Body.Document.FIToFICstmrCdtTrf"
            );
            if (originalDoc) {
                const originalPaymentInfo = getNestedValue(originalDoc, "CdtTrfTxInf");
                const debtorAcctIban = getTextContent(originalPaymentInfo, "DbtrAcct.Id.IBAN");
                const debtorAcctOthr = getTextContent(originalPaymentInfo, "DbtrAcct.Id.Othr.Id");
                uniqueIdentifierValue =
                    debtorAcctIban ||
                    debtorAcctOthr ||
                    getTextContent(originalPaymentInfo, "PmtId.InstrId") ||
                    generateUniqueId();
            }

            return {
                message: originalMxRawXml,
                uniqueIdentifier: uniqueIdentifierValue,
                convertedFrom: "MT103",
                convertedTo: "MX103",
                status: "success",
                error: null,
            };
        }
        // --- End of DB fetch attempt. If originalMxRawXml is null, proceed with MT->MX conversion ---

        const uniqueIdentifier = generateUniqueId();

        // Set uniqueIdentifierValue based on the account from tag50K or tag50F
        let primaryIdentifier = null;
        if (parsedDataToBeConverted.tag50K) {
            const debtorInfo = parseAccountInfo(parsedDataToBeConverted.tag50K);
            if (debtorInfo && debtorInfo.account) {
                primaryIdentifier = debtorInfo.account;
            }
        }
        if (!primaryIdentifier && parsedDataToBeConverted.tag50F) {
            const debtorInfo = parseAccountInfo(parsedDataToBeConverted.tag50F);
            if (debtorInfo && debtorInfo.account) {
                primaryIdentifier = debtorInfo.account;
            }
        }
        uniqueIdentifierValue = primaryIdentifier || uniqueIdentifier;

        const messageId = parsedDataToBeConverted.tag20 || "NOTPROVIDED";
        const currentTimestamp = getCurrentTimestamp();

        const rawSenderBICFromHeader = parsedDataToBeConverted.tagHeaderBlock1?.substr(3, 11);
        const rawReceiverBICFromHeader = parsedDataToBeConverted.tagHeaderBlock2?.substr(4, 11);

        const saaSenderBIC = get11CharBIC(rawSenderBICFromHeader);
        const saaReceiverBIC = get11CharBIC(rawReceiverBICFromHeader);

        // Parse amounts
        const settlementAmountInfo = parseAmountField(parsedDataToBeConverted.tag32A);
        const instructedAmountInfo = parsedDataToBeConverted.tag33B
            ? parseCurrencyAmountField(parsedDataToBeConverted.tag33B)
            : null;

        // Build SAA Envelope
        const root = xmlbuilder
            .create("Saa:DataPDU", { version: "1.0", encoding: "UTF-8" })
            .att("xmlns:Saa", "urn:swift:saa:xsd:saa.2.0")
            .att("xmlns:Sw", "urn:swift:snl:ns.Sw")
            .att("xmlns:SwInt", "urn:swift:snl:ns.SwInt")
            .att("xmlns:SwGbl", "urn:swift:snl:ns.SwGbl")
            .att("xmlns:SwSec", "urn:swift:snl:ns.SwSec");

        const saaHeader = root.ele("Saa:Header");
        saaHeader.ele("Saa:Revision", "2.0.14");
        const saaMessage = saaHeader.ele("Saa:Message");
        const currentDateYYMMDD = getCurrentDateYYMMDD();
        const randomEightDigits = generateRandomNumericString(8);
        saaMessage.ele(
            "Saa:SenderReference",
            `${saaSenderBIC}008$${currentDateYYMMDD}${randomEightDigits}`
        );
        saaMessage.ele("Saa:MessageIdentifier", "pacs.008.001.08");
        saaMessage.ele("Saa:Format", "MX");
        saaMessage.ele("Saa:SubFormat", "Input");

        const saaSender = saaMessage.ele("Saa:Sender");
        saaSender.ele(
            "Saa:DN",
            `ou=xxx,o=${saaSenderBIC.toLowerCase().substring(0, 8)},o=swift`
        );
        const senderFullName = saaSender.ele("Saa:FullName");
        senderFullName.ele("Saa:X1", saaSenderBIC);
        senderFullName.ele("Saa:X2", "xxx");

        const saaReceiver = saaMessage.ele("Saa:Receiver");
        saaReceiver.ele(
            "Saa:DN",
            `ou=xxx,o=${saaReceiverBIC.toLowerCase().substring(0, 8)},o=swift`
        );
        const receiverFullName = saaReceiver.ele("Saa:FullName");
        receiverFullName.ele("Saa:X1", saaReceiverBIC);
        receiverFullName.ele("Saa:X2", "xxx");

        const saaInterfaceInfo = saaMessage.ele("Saa:InterfaceInfo");
        saaInterfaceInfo.ele("Saa:MessageCreator", "SwiftPortal");
        saaInterfaceInfo.ele("Saa:MessageContext", "Live");
        saaInterfaceInfo.ele("Saa:MessageNature", "Financial");

        const saaNetworkInfo = saaMessage.ele("Saa:NetworkInfo");
        saaNetworkInfo.ele("Saa:Priority", "Normal");
        saaNetworkInfo.ele("Saa:IsPossibleDuplicate", "false");
        saaNetworkInfo.ele("Saa:Service", "swift.finplus!pf");
        const swiftNetInfo = saaNetworkInfo.ele("Saa:SWIFTNetNetworkInfo");
        swiftNetInfo.ele("Saa:RequestType", "pacs.008.001.08");
        swiftNetInfo.ele("Saa:RequestSubtype", "swift.cbprplus.02");
        swiftNetInfo.ele("Saa:Reference", uniqueIdentifier);
        swiftNetInfo.ele("Saa:IsPossibleDuplicateResponse", "false");
        saaMessage.ele(
            "Saa:ExpiryDateTime",
            new Date(Date.now() + 24 * 60 * 60 * 1000)
                .toISOString()
                .replace(/[-:T]/g, "")
                .substr(0, 14)
        );

        const saaBody = root.ele("Saa:Body");

        // AppHdr
        const appHdr = saaBody.ele("AppHdr", {
            xmlns: "urn:iso:std:iso:20022:tech:xsd:head.001.001.02",
        });
        appHdr.ele("Fr").ele("FIId").ele("FinInstnId").ele("BICFI", saaSenderBIC);
        appHdr.ele("To").ele("FIId").ele("FinInstnId").ele("BICFI", saaReceiverBIC);
        appHdr.ele("BizMsgIdr", messageId);
        appHdr.ele("MsgDefIdr", "pacs.008.001.08");
        appHdr.ele("BizSvc", "swift.cbprplus.02");
        appHdr.ele("CreDt", currentTimestamp);

        // Supplementary Data for original MT headers
        const splmtryDataAppHdr = appHdr.ele("SplmtryData");
        splmtryDataAppHdr.ele("PlcAndNm", "MT_HEADER_METADATA");
        const envlpAppHdr = splmtryDataAppHdr.ele("Envlp");
        const cntsAppHdr = envlpAppHdr.ele("Cnts");
        if (parsedDataToBeConverted.tagHeaderBlock1) {
            const item1 = cntsAppHdr.ele("Item");
            item1.ele("Tp", "OriginalBlock1");
            item1.ele("Val", parsedDataToBeConverted.tagHeaderBlock1);
            const session = parsedDataToBeConverted.tagHeaderBlock1.substr(14, 4);
            const sequence = parsedDataToBeConverted.tagHeaderBlock1.substr(18, 6);
            if (session.match(/^\d{4}$/)) {
                const itemSession = cntsAppHdr.ele("Item");
                itemSession.ele("Tp", "OriginalSession");
                itemSession.ele("Val", session);
            }
            if (sequence.match(/^\d{6}$/)) {
                const itemSequence = cntsAppHdr.ele("Item");
                itemSequence.ele("Tp", "OriginalSequence");
                itemSequence.ele("Val", sequence);
            }
        }
        if (parsedDataToBeConverted.tagHeaderBlock2) {
            const item2 = cntsAppHdr.ele("Item");
            item2.ele("Tp", "OriginalBlock2");
            item2.ele("Val", parsedDataToBeConverted.tagHeaderBlock2);
        }
        if (parsedDataToBeConverted.tagHeaderBlock3) {
            const item3 = cntsAppHdr.ele("Item");
            item3.ele("Tp", "OriginalBlock3");
            item3.ele("Val", parsedDataToBeConverted.tagHeaderBlock3);
        }

        // Document (pacs.008.001.08)
        const document = saaBody.ele("Document", {
            xmlns: "urn:iso:std:iso:20022:tech:xsd:pacs.008.001.08",
        });
        const fiToFICstmrCdtTrf = document.ele("FIToFICstmrCdtTrf");

        // Group Header
        const grpHdr = fiToFICstmrCdtTrf.ele("GrpHdr");
        grpHdr.ele("MsgId", messageId);
        grpHdr.ele("CreDtTm", currentTimestamp);
        grpHdr.ele("NbOfTxs", "1");
        const sttlmInf = grpHdr.ele("SttlmInf");
        sttlmInf.ele("SttlmMtd", "INDA");

        // Credit Transfer Transaction Information
        const cdtTrfTxInf = fiToFICstmrCdtTrf.ele("CdtTrfTxInf");

        // Payment Identification (:20:)
        const pmtId = cdtTrfTxInf.ele("PmtId");
        if (parsedDataToBeConverted.tag20) {
            pmtId.ele("InstrId", parsedDataToBeConverted.tag20);
            pmtId.ele("EndToEndId", parsedDataToBeConverted.tag20);
        } else {
            pmtId.ele("InstrId", "NOTPROVIDED");
            pmtId.ele("EndToEndId", "NOTPROVIDED");
        }

        // Payment Type Information (:23B:, :23E:, :26T:)
        const pmtTpInf = cdtTrfTxInf.ele("PmtTpInf");
        if (parsedDataToBeConverted.tag23B) {
            pmtTpInf.ele("SvcLvl").ele("Prtry", parsedDataToBeConverted.tag23B);
        }
        if (parsedDataToBeConverted.tag23E) {
            pmtTpInf.ele("LclInstrm").ele("Prtry", parsedDataToBeConverted.tag23E);
        }
        if (parsedDataToBeConverted.tag26T) {
            pmtTpInf.ele("CtgyPurp").ele("Prtry", parsedDataToBeConverted.tag26T);
        }

        // Interbank Settlement Amount and Date (:32A:)
        if (settlementAmountInfo.amount && settlementAmountInfo.currency) {
            cdtTrfTxInf
                .ele("IntrBkSttlmAmt", settlementAmountInfo.amount)
                .att("Ccy", settlementAmountInfo.currency);
        }
        if (settlementAmountInfo.date) {
            cdtTrfTxInf.ele("IntrBkSttlmDt", settlementAmountInfo.date);
        }

        // Instructed Amount (:33B:)
        if (
            instructedAmountInfo &&
            instructedAmountInfo.amount &&
            instructedAmountInfo.currency
        ) {
            cdtTrfTxInf
                .ele("InstdAmt", instructedAmountInfo.amount)
                .att("Ccy", instructedAmountInfo.currency);
        }

        // Charges Information (:71A:, :71F:)
        if (parsedDataToBeConverted.tag71A) {
            let chargeBearerCode = "";
            const tag71AValue = parsedDataToBeConverted.tag71A.toUpperCase();
            if (tag71AValue === "SHA") {
                chargeBearerCode = "SHAR";
            } else if (tag71AValue === "OUR") {
                chargeBearerCode = "DEBT";
            } else if (tag71AValue === "BEN") {
                chargeBearerCode = "CRED";
            }
            if (chargeBearerCode) {
                cdtTrfTxInf.ele("ChrgBr", chargeBearerCode);
            }
        }
        if (parsedDataToBeConverted.tag71F) {
            const chargesInfo = parseAmountField(`000000${parsedDataToBeConverted.tag71F}`);
            if (chargesInfo.amount && chargesInfo.currency) {
                cdtTrfTxInf
                    .ele("ChrgsInf")
                    .ele("Amt", chargesInfo.amount)
                    .att("Ccy", chargesInfo.currency);
            }
        }

        // Helper to add Agent
        const addAgent = (parentElement, agentTypeTag, mtFieldValue) => {
            if (mtFieldValue) {
                const agentInfo = parseAccountInfo(mtFieldValue);
                if (agentInfo.bic || agentInfo.name) {
                    const agentElement = parentElement.ele(agentTypeTag);
                    const finInstnId = agentElement.ele("FinInstnId");
                    if (agentInfo.bic) {
                        finInstnId.ele("BICFI", get11CharBIC(agentInfo.bic));
                    } else if (agentInfo.name) {
                        const nmAndAdr = finInstnId.ele("NmAndAdr");
                        nmAndAdr.ele("Nm", agentInfo.name);
                        agentInfo.addressLines.forEach((line) => {
                            if (line.trim()) nmAndAdr.ele("AdrLine", line.trim());
                        });
                    }

                    if (
                        agentInfo.account &&
                        (agentTypeTag === "DbtrAgt" ||
                            agentTypeTag === "CdtrAgt" ||
                            agentTypeTag === "IntrmyAgt1" ||
                            agentTypeTag === "InstgAgt" ||
                            agentTypeTag === "InstdAgt")
                    ) {
                        const acctElement = agentElement.ele(`${agentTypeTag}Acct`);
                        acctElement.ele("Id").ele("Othr").ele("Id", agentInfo.account);
                    }
                }
            }
        };

        // Instructing Agent (:53A/B/D:)
        addAgent(
            cdtTrfTxInf,
            "InstgAgt",
            parsedDataToBeConverted.tag53A ||
                parsedDataToBeConverted.tag53B ||
                parsedDataToBeConverted.tag53D
        );

        // Instructed Agent (Receiver of MT103 - from Header Block 2)
        if (saaReceiverBIC && saaReceiverBIC !== "UNKNOWNBICXXX") {
            const instdAgt = cdtTrfTxInf.ele("InstdAgt");
            instdAgt.ele("FinInstnId").ele("BICFI", saaReceiverBIC);
        }

        // Intermediary Agent 1 (:56A/C/D:)
        addAgent(
            cdtTrfTxInf,
            "IntrmyAgt1",
            parsedDataToBeConverted.tag56A ||
                parsedDataToBeConverted.tag56C ||
                parsedDataToBeConverted.tag56D
        );

        // Debtor (:50K: or :50F:)
        if (parsedDataToBeConverted.tag50K || parsedDataToBeConverted.tag50F) {
            const debtorDetails = parseAccountInfo(
                parsedDataToBeConverted.tag50K || parsedDataToBeConverted.tag50F
            );
            const dbtr = cdtTrfTxInf.ele("Dbtr");
            if (debtorDetails.name) {
                dbtr.ele("Nm", debtorDetails.name);
                if (debtorDetails.addressLines.length > 0) {
                    const pstlAdr = dbtr.ele("PstlAdr");
                    debtorDetails.addressLines.forEach((line) => {
                        if (line.trim()) pstlAdr.ele("AdrLine", line.trim());
                    });
                }
            }
            if (debtorDetails.account) {
                const acct = dbtr.ele("Acct").ele("Id");
                if (debtorDetails.account.match(/^[A-Z]{2}\d{2}/)) {
                    acct.ele("IBAN", debtorDetails.account);
                } else {
                    acct.ele("Othr").ele("Id", debtorDetails.account);
                }
            }
        }

        // Debtor Agent (:52A/D:)
        addAgent(
            cdtTrfTxInf,
            "DbtrAgt",
            parsedDataToBeConverted.tag52A || parsedDataToBeConverted.tag52D
        );

        // Creditor (:59: or :59A:)
        if (parsedDataToBeConverted.tag59 || parsedDataToBeConverted.tag59A) {
            const creditorDetails = parseAccountInfo(
                parsedDataToBeConverted.tag59 || parsedDataToBeConverted.tag59A
            );
            const cdtr = cdtTrfTxInf.ele("Cdtr");
            if (creditorDetails.name) {
                cdtr.ele("Nm", creditorDetails.name);
                if (creditorDetails.addressLines.length > 0) {
                    const pstlAdr = cdtr.ele("PstlAdr");
                    creditorDetails.addressLines.forEach((line) => {
                        if (line.trim()) pstlAdr.ele("AdrLine", line.trim());
                    });
                }
            }
            if (creditorDetails.account) {
                const acct = cdtr.ele("Acct").ele("Id");
                if (creditorDetails.account.match(/^[A-Z]{2}\d{2}/)) {
                    acct.ele("IBAN", creditorDetails.account);
                } else {
                    acct.ele("Othr").ele("Id", creditorDetails.account);
                }
            }
        }

        // Creditor Agent (:57A/B/D:)
        addAgent(
            cdtTrfTxInf,
            "CdtrAgt",
            parsedDataToBeConverted.tag57A ||
                parsedDataToBeConverted.tag57B ||
                parsedDataToBeConverted.tag57D
        );

        // Remittance Information (:70:)
        if (parsedDataToBeConverted.tag70) {
            cdtTrfTxInf.ele("RmtInf").ele("Ustrd", parsedDataToBeConverted.tag70);
        }

        // Instruction For Creditor Agent (:72:)
        if (parsedDataToBeConverted.tag72) {
            const instrInf = parsedDataToBeConverted.tag72
                .split("\n")
                .map((s) => s.trim())
                .join(" ");
            cdtTrfTxInf.ele("InstrForCdtrAgt").ele("InstrInf", instrInf);
        }

        const mxXmlString = root.end({ pretty: true });

        return {
            message: mxXmlString,
            uniqueIdentifier: uniqueIdentifierValue,
            convertedFrom: "MT103",
            convertedTo: "MX103",
            status: "success",
            error: null,
        };
    } catch (error) {
        console.error(`Failed to convert MT103 to MX pacs.008: ${error.message}`, error.stack);
        return {
            message: null,
            uniqueIdentifier: uniqueIdentifierValue,
            convertedFrom: "MT103",
            convertedTo: "MX103",
            status: "failed",
            error: error.message,
        };
    }
};

// Parse MX XML and extract requested fields
export async function parseMxDetails(mxXml) {
    if (!mxXml) return null;

    const parser = new xml2js.Parser({
        explicitArray: false,
        tagNameProcessors: [xml2js.processors.stripPrefix],
        attrNameProcessors: [xml2js.processors.stripPrefix]
    });

    const parsed = await parser.parseStringPromise(mxXml);

    // Support both prefixed and unprefixed tags
    // AppHdr
    let appHdr = getNestedValue(parsed, "DataPDU.Body.AppHdr") || getNestedValue(parsed, "AppHdr");
    if (!appHdr) appHdr = getNestedValue(parsed, "DataPDU.Body.head:AppHdr") || getNestedValue(parsed, "head:AppHdr");

    // Document - support both pacs.008 (FIToFICstmrCdtTrf) and pacs.009 (FIToFICdtTrf)
    let doc = getNestedValue(parsed, "DataPDU.Body.Document.FIToFICstmrCdtTrf") || getNestedValue(parsed, "Document.FIToFICstmrCdtTrf");
    if (!doc) doc = getNestedValue(parsed, "DataPDU.Body.Document.FIToFICdtTrf") || getNestedValue(parsed, "Document.FIToFICdtTrf");
    if (!doc) doc = getNestedValue(parsed, "DataPDU.Body.pacs:Document.pacs:FIToFICstmrCdtTrf") || getNestedValue(parsed, "pacs:Document.pacs:FIToFICstmrCdtTrf");
    if (!doc) doc = getNestedValue(parsed, "DataPDU.Body.pacs:Document.pacs:FIToFICdtTrf") || getNestedValue(parsed, "pacs:Document.pacs:FIToFICdtTrf");

    // Group Header
    let grp = getNestedValue(doc, "GrpHdr") || getNestedValue(doc, "pacs:GrpHdr") || {};
    // Transaction Info
    let tx = getNestedValue(doc, "CdtTrfTxInf") || getNestedValue(doc, "pacs:CdtTrfTxInf") || {};
    const firstTx = Array.isArray(tx) ? tx[0] : tx;

     const amountNode2 = firstTx?.InstdAmt;
        // Extract secondary amount (InstdAmt - Instructed Amount)
    const InstAmt = amountNode2 && typeof amountNode2 === "object" && amountNode2._ ? amountNode2._ : amountNode2;
    const InstCurr = amountNode2 && typeof amountNode2 === "object" && (amountNode2.$?.Ccy || amountNode2["$"]?.Ccy);

    // Amount node
    const amountNode = firstTx?.InstdAmt || firstTx?.IntrBkSttlmAmt || firstTx?.["pacs:InstdAmt"] || firstTx?.["pacs:IntrBkSttlmAmt"];
    const amount = amountNode && typeof amountNode === "object" && amountNode._ ? amountNode._ : (typeof amountNode === "object" ? amountNode["_"] : amountNode);
    const currency = amountNode && typeof amountNode === "object" && (amountNode.$?.Ccy || amountNode["$"]?.Ccy);

    // Extract agent BICs and names
    const instgAgtBic = getTextContent(firstTx, "InstgAgt.FinInstnId.BICFI") || getTextContent(firstTx, "pacs:InstgAgt.pacs:FinInstnId.pacs:BICFI") || null;
    const instgAgtName = getTextContent(firstTx, "InstgAgt.FinInstnId.NmAndAdr.Nm") || getTextContent(firstTx, "pacs:InstgAgt.pacs:FinInstnId.pacs:NmAndAdr.pacs:Nm") || null;
    const cdtrAgtBic = getTextContent(firstTx, "CdtrAgt.FinInstnId.BICFI") || getTextContent(firstTx, "pacs:CdtrAgt.pacs:FinInstnId.pacs:BICFI") || null;
    const cdtrAgtName = getTextContent(firstTx, "CdtrAgt.FinInstnId.NmAndAdr.Nm") || getTextContent(firstTx, "pacs:CdtrAgt.pacs:FinInstnId.pacs:NmAndAdr.pacs:Nm") || null;
    const intrmyAgt1Bic = getTextContent(firstTx, "IntrmyAgt1.FinInstnId.BICFI") || getTextContent(firstTx, "pacs:IntrmyAgt1.pacs:FinInstnId.pacs:BICFI") || null;

    // Extract settlement method
    const settlementMethod = getTextContent(grp, "SttlmInf.SttlmMtd") || getTextContent(grp, "pacs:SttlmInf.pacs:SttlmMtd") || "N/A";
    const chargeBear = getTextContent(firstTx, "ChrgBr") || getTextContent(firstTx, "pacs:ChrgBr") || "N/A";

    // Determine coverage (COV/NON-COV) from ChargeBearer or other fields
    const isCOV = settlementMethod === "COVE" || chargeBear === "CRED" ? "COV" : "NON-COV";

    return {
        // Basic message info
        messageId:
            getTextContent(grp, "MsgId") || getTextContent(grp, "pacs:MsgId") ||
            getTextContent(appHdr, "BizMsgIdr") || getTextContent(appHdr, "head:BizMsgIdr") || null,
        instructionId: getTextContent(firstTx, "PmtId.InstrId") || getTextContent(firstTx, "pacs:PmtId.pacs:InstrId") || null,
        endToEndId: getTextContent(firstTx, "PmtId.EndToEndId") || getTextContent(firstTx, "pacs:PmtId.pacs:EndToEndId") || null,
        
        // Message type and channel
        messageType: getTextContent(appHdr, "MsgDefIdr") || getTextContent(appHdr, "head:MsgDefIdr") || "pacs.008",
        channelReceived: "SWIFT", // Default - can be enhanced based on app context
        
        // Amount
        amount: amount ?? null,
        currency: currency ?? null,
        instructedAmount: InstAmt || null,
        instructedCurrency: InstCurr || null,
        
        
        // Ordering Customer (Debtor)
        debtorName:
            getTextContent(firstTx, "Dbtr.Nm") || getTextContent(firstTx, "pacs:Dbtr.pacs:Nm") ||
            getTextContent(firstTx, "InstgAgt.FinInstnId.BICFI") || getTextContent(firstTx, "pacs:InstgAgt.pacs:FinInstnId.pacs:BICFI") || null,
        debtorAccount:
            getTextContent(firstTx, "Dbtr.Acct.Id.IBAN") || getTextContent(firstTx, "Dbtr.Acct.Id.Othr.Id") ||
            getTextContent(firstTx, "DbtrAcct.Id.IBAN") || getTextContent(firstTx, "DbtrAcct.Id.Othr.Id") ||
            getTextContent(firstTx, "InstgAgt.FinInstnId.Nm") ||
            getTextContent(firstTx, "pacs:Dbtr.pacs:Acct.pacs:Id.pacs:IBAN") || getTextContent(firstTx, "pacs:Dbtr.pacs:Acct.pacs:Id.pacs:Othr.pacs:Id") || null,
        debtorBic: instgAgtBic,
        
        // Sending Bank (Instructing Agent)
        sendingBankBic: getTextContent(appHdr, "Fr.FIId.FinInstnId.BICFI") || getTextContent(appHdr, "head:Fr.head:FIId.head:FinInstnId.head:BICFI") || null,
        sendingBankName: instgAgtName,
        
        // Correspondent Bank (Intermediary)
        correspondentBankBic: intrmyAgt1Bic,
        correspondentBankName: getTextContent(firstTx, "IntrmyAgt1.FinInstnId.NmAndAdr.Nm") || getTextContent(firstTx, "pacs:IntrmyAgt1.pacs:FinInstnId.pacs:NmAndAdr.pacs:Nm") || null,
        
        // Beneficiary (Creditor)
        creditorName:
            getTextContent(firstTx, "Cdtr.Nm") || getTextContent(firstTx, "pacs:Cdtr.pacs:Nm") ||
            getTextContent(firstTx, "Cdtr.FinInstnId.NmAndAdr.Nm") || getTextContent(firstTx, "pacs:Cdtr.pacs:FinInstnId.pacs:NmAndAdr.pacs:Nm") ||
            getTextContent(firstTx, "CdtrAgt.FinInstnId.BICFI") || getTextContent(firstTx, "pacs:CdtrAgt.pacs:FinInstnId.pacs:BICFI") || null,
        creditorAccount:
            getTextContent(firstTx, "Cdtr.Acct.Id.IBAN") || getTextContent(firstTx, "Cdtr.Acct.Id.Othr.Id") ||
            getTextContent(firstTx, "CdtrAcct.Id.IBAN") || getTextContent(firstTx, "CdtrAcct.Id.Othr.Id") ||
            getTextContent(firstTx, "pacs:Cdtr.pacs:Acct.pacs:Id.pacs:IBAN") || getTextContent(firstTx, "pacs:Cdtr.pacs:Acct.pacs:Id.pacs:Othr.pacs:Id") || null,
        
        // Receiving Bank (Creditor Agent)
        receivingBankBic: getTextContent(appHdr, "To.FIId.FinInstnId.BICFI") || getTextContent(appHdr, "head:To.head:FIId.head:FinInstnId.head:BICFI") || null,
        receivingBankName: cdtrAgtName,
        
        // Value date and settlement
        valueDate: getTextContent(firstTx, "IntrBkSttlmDt") || getTextContent(firstTx, "pacs:IntrBkSttlmDt") || null,
        settlementDate:
            getTextContent(firstTx, "IntrBkSttlmDt") || getTextContent(firstTx, "SttlmInf.SttlmDt") || getTextContent(firstTx, "pacs:IntrBkSttlmDt") || getTextContent(firstTx, "pacs:SttlmInf.pacs:SttlmDt") || null,
        settlementMethod: settlementMethod,
        

        
        
        // Purpose of payment
        purposeCode:
            getTextContent(firstTx, "PmtTpInf.CtgyPurp.Prtry") || getTextContent(firstTx, "PmtTpInf.CtgyPurp.Cd") ||
            getTextContent(firstTx, "pacs:PmtTpInf.pacs:CtgyPurp.pacs:Prtry") || getTextContent(firstTx, "pacs:PmtTpInf.pacs:CtgyPurp.pacs:Cd") || null,
        remittanceInfo: getTextContent(firstTx, "RmtInf.Ustrd") || getTextContent(firstTx, "pacs:RmtInf.pacs:Ustrd") || null,
        
        // Status and processing
        transactionStatus:
            getTextContent(firstTx, "TxSts") || getTextContent(firstTx, "Sts") || getTextContent(firstTx, "pacs:TxSts") || getTextContent(firstTx, "pacs:Sts") || "Processed",
        
        // Conversion info
        mxConversionApplied: "Yes",
        isCOVPayment: isCOV,
        
        // Timestamps
        createdAt: getTextContent(appHdr, "CreDt") || getTextContent(appHdr, "head:CreDt") || null,
        
        // Raw parsed for advanced usage
        rawParsed: parsed,
    };
}

// =======================
// PRINT FILE GENERATION
// =======================

// Build human-readable text from parsed MX details
export function buildPrintableMxText(details, fileName = null) {
    if (!details) {
        return "NO DETAILS AVAILABLE\n";

    }

    const safe = (v) =>
        v === undefined || v === null || v === "" ? "N/A" : String(v);

    const lines = [];

    lines.push("=================================================================");
    lines.push("                    SWIFT PAYMENT ADVICE");
    lines.push("                    TRANSACTION DETAILS");
    lines.push("=================================================================");
    lines.push("");

    // Section 1: Message Information
    lines.push("1. MESSAGE INFORMATION");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   Message ID            : ${safe(details.messageId)}`);
    lines.push(`   Instruction ID        : ${safe(details.instructionId)}`);
    lines.push(`   End-to-End ID         : ${safe(details.endToEndId)}`);
    lines.push("");

    // Section 2: Ordering Customer (Debtor/Sender)
    lines.push("2. ORDERING CUSTOMER (DEBTOR)");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   Name                  : ${safe(details.debtorName)}`);
    lines.push(`   Account               : ${safe(details.debtorAccount)}`);
    lines.push(`   BIC                   : ${safe(details.debtorBic)}`);
    lines.push("");

    // Section 3: Sending Bank
    lines.push("3. SENDING BANK");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   BIC                   : ${safe(details.sendingBankBic)}`);
    lines.push(`   Name                  : ${safe(details.sendingBankName)}`);
    lines.push("");

    // Section 4: Correspondent Bank (if any)
    lines.push("4. CORRESPONDENT BANK");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   BIC                   : ${safe(details.correspondentBankBic)}`);
    lines.push(`   Name                  : ${safe(details.correspondentBankName)}`);
    lines.push(`   Settlement Date      : ${safe(details.settlementDate)}`);
    lines.push("");

    // Section 5: Beneficiary (Creditor)
    lines.push("5. BENEFICIARY (CREDITOR)");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   Name                  : ${safe(details.creditorName)}`);
    lines.push(`   Account               : ${safe(details.creditorAccount)}`);
    lines.push(`   Narration            : ${safe(details.remittanceInfo)}`);
    lines.push("");

    // Section 6: Receiving Bank
    lines.push("6. RECEIVING BANK");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   BIC                   : ${safe(details.receivingBankBic)}`);
    lines.push(`   Name                  : ${safe(details.receivingBankName)}`);
    lines.push("");

    // Section 7: Transaction Details
    lines.push("7. TRANSACTION DETAILS");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   IntrBkSttlmt Currency : ${safe(details.currency)}`);
    lines.push(`   IntrBkSttlmt Amount   : ${safe(details.amount)}`);
    lines.push(`   Instructed Amount     : ${safe(details.instructedAmount)}`);
    lines.push(`   Instructed Currency   : ${safe(details.instructedCurrency)}`);
    lines.push("");

    // // Section 8: Purpose of Payment
    // lines.push("8. PURPOSE OF PAYMENT");
    // lines.push("-----------------------------------------------------------------");
    // lines.push(`   Purpose Code          : ${safe(details.purposeCode)}`);
    // lines.push(`   Remittance Info       : ${safe(details.remittanceInfo)}`);
    // lines.push("");

    // // Section 9: Status & Processing
    // lines.push("9. STATUS & PROCESSING");
    // lines.push("-----------------------------------------------------------------");
    // lines.push(`   Transaction Status    : ${safe(details.transactionStatus)}`);
    // lines.push(`   MX/MT Conversion      : ${safe(details.mxConversionApplied)}`);
    // lines.push("");

    lines.push("=================================================================");
    lines.push(`   Created At            : ${safe(details.createdAt)}`);
    lines.push(`   FILE NAME             : ${safe(details.fileName || fileName)}`);
    lines.push(`   PRINT TIMESTAMP       : ${new Date().toISOString()}`);
    lines.push("=================================================================");
    lines.push("");

    return lines.join("\n");
}

// Generate a .txt file from MX XML, ready for printing
export async function generateMxPrintFile(mxXml, options = {}) {
    const {
        outputDir = path.join(__dirname, "printouts"),
        fileNamePrefix = "payment_advice_",
    } = options;

    // 1) Extract details from the MX
    const details = await parseMxDetails(mxXml);

    // 2) Build file name BEFORE generating content (prefer Instruction ID, else timestamp)
    const safeInstrId =
        details && details.instructionId
            ? String(details.instructionId).replace(/[^A-Za-z0-9_\-]/g, "_")
            : `noInstrId_${Date.now()}`;

    const fileName = `${fileNamePrefix}${safeInstrId}.txt`;
    const filePath = path.join(outputDir, fileName);

    // 3) Build printable text content with the filename
    const textContent = buildPrintableMxText(details, fileName);

    // 4) Ensure output directory exists
    await fs.promises.mkdir(outputDir, { recursive: true });

    // 5) Write to disk
    await fs.promises.writeFile(filePath, textContent, "utf8");

    return {
        filePath,
        fileName,
        textContent,
        details,
    };
}

// =======================
// OUTWARD TRANSACTION ANALYTICS
// =======================

/**
 * Extract detailed analytics for sent/outward transactions
 * Supports MT103, MT202COV, pacs.008, pacs.009, etc.
 */
export async function parseOutwardTransactionAnalytics(mxXml, additionalContext = {}) {
    if (!mxXml) return null;

    const parser = new xml2js.Parser({
        explicitArray: false,
        tagNameProcessors: [xml2js.processors.stripPrefix],
        attrNameProcessors: [xml2js.processors.stripPrefix]
    });

    const parsed = await parser.parseStringPromise(mxXml);

    // Support both prefixed and unprefixed tags
    let appHdr = getNestedValue(parsed, "DataPDU.Body.AppHdr") || getNestedValue(parsed, "AppHdr");
    if (!appHdr) appHdr = getNestedValue(parsed, "DataPDU.Body.head:AppHdr") || getNestedValue(parsed, "head:AppHdr");

    let doc = getNestedValue(parsed, "DataPDU.Body.Document.FIToFICstmrCdtTrf") || getNestedValue(parsed, "Document.FIToFICstmrCdtTrf");
    if (!doc) doc = getNestedValue(parsed, "DataPDU.Body.Document.FIToFICdtTrf") || getNestedValue(parsed, "Document.FIToFICdtTrf");

    let grp = getNestedValue(doc, "GrpHdr") || getNestedValue(doc, "pacs:GrpHdr") || {};
    let tx = getNestedValue(doc, "CdtTrfTxInf") || getNestedValue(doc, "pacs:CdtTrfTxInf") || {};
    const firstTx = Array.isArray(tx) ? tx[0] : tx;

    // Extract amount info
    const amountNode =  firstTx?.IntrBkSttlmAmt;
    const amountNode2 = firstTx?.InstdAmt;
    
    // Extract primary amount
    const amount = amountNode && typeof amountNode === "object" && amountNode._ ? amountNode._ : amountNode;
    const currency = amountNode && typeof amountNode === "object" && (amountNode.$?.Ccy || amountNode["$"]?.Ccy);
    
    // Extract secondary amount (InstdAmt - Instructed Amount)
    const InstAmt = amountNode2 && typeof amountNode2 === "object" && amountNode2._ ? amountNode2._ : amountNode2;
    const InstCurr = amountNode2 && typeof amountNode2 === "object" && (amountNode2.$?.Ccy || amountNode2["$"]?.Ccy);

    // Extract timestamp
    const createdAt = getTextContent(appHdr, "CreDt") || getTextContent(appHdr, "head:CreDt") || new Date().toISOString();
    const transmissionTime = new Date(createdAt).toLocaleString();

    // Message type detection
    let messageType = "Unknown";
    const msgDefIdr = getTextContent(appHdr, "MsgDefIdr") || getTextContent(appHdr, "head:MsgDefIdr") || "";
    if (msgDefIdr.includes("pacs.008")) messageType = "pacs.008 (MX)";
    else if (msgDefIdr.includes("pacs.009")) messageType = "pacs.009 (MX)";
    else if (msgDefIdr.includes("pacs")) messageType = "MX (Generic)";
    else messageType = "MT103 (MT)";

    return {
        // Sender Information
        senderBankBic: getTextContent(appHdr, "Fr.FIId.FinInstnId.BICFI") || getTextContent(appHdr, "head:Fr.head:FIId.head:FinInstnId.head:BICFI") || null,
        senderBankName: getTextContent(firstTx, "DbtrAgt.FinInstnId.NmAndAdr.Nm") || getTextContent(firstTx, "pacs:DbtrAgt.pacs:FinInstnId.pacs:NmAndAdr.pacs:Nm") || null,
        senderBranchDept: additionalContext?.senderBranch || "N/A",
        
        // Debit Account
        debitAccountNumber:
            getTextContent(firstTx, "Dbtr.Acct.Id.IBAN") || getTextContent(firstTx, "Dbtr.Acct.Id.Othr.Id") ||
            getTextContent(firstTx, "DbtrAcct.Id.IBAN") || getTextContent(firstTx, "DbtrAcct.Id.Othr.Id") || null,
        debitCustomerName:
            getTextContent(firstTx, "Dbtr.Nm") || getTextContent(firstTx, "pacs:Dbtr.pacs:Nm") || null,

        // Beneficiary Bank
        beneficiaryBankBic: getTextContent(appHdr, "To.FIId.FinInstnId.BICFI") || getTextContent(appHdr, "head:To.head:FIId.head:FinInstnId.head:BICFI") || null,
        beneficiaryBankName: getTextContent(firstTx, "CdtrAgt.FinInstnId.NmAndAdr.Nm") || getTextContent(firstTx, "pacs:CdtrAgt.pacs:FinInstnId.pacs:NmAndAdr.pacs:Nm") || null,
        beneficiaryCountry: additionalContext?.beneficiaryCountry || null,

        // Intermediary
        intermediaryBankBic: getTextContent(firstTx, "IntrmyAgt1.FinInstnId.BICFI") || getTextContent(firstTx, "pacs:IntrmyAgt1.pacs:FinInstnId.pacs:BICFI") || null,
        intermediaryBankName: getTextContent(firstTx, "IntrmyAgt1.FinInstnId.NmAndAdr.Nm") || getTextContent(firstTx, "pacs:IntrmyAgt1.pacs:FinInstnId.pacs:NmAndAdr.pacs:Nm") || null,

        // Transaction Details
        messageType: messageType,
        currency: currency || null,
        amount: amount || null,
        InstAmt: InstAmt || null,
        InstCurr: InstCurr || null,
        
        // Channels & Posting
        postingChannel: additionalContext?.postingChannel || "SWIFT",
        transmissionTime: transmissionTime,
        
        // Status
        transactionStatus: getTextContent(firstTx, "TxSts") || getTextContent(firstTx, "Sts") || additionalContext?.status || "Sent",
        swiftAckStatus: additionalContext?.swiftAckStatus || "Awaiting ACK",
        
        // Conversion
        mxMtConversionApplied: msgDefIdr.includes("pacs") ? "Yes" : "No",
        
        // Message IDs
        messageId: getTextContent(grp, "MsgId") || getTextContent(appHdr, "BizMsgIdr") || null,
        instructionId: getTextContent(firstTx, "PmtId.InstrId") || null,
        endToEndId: getTextContent(firstTx, "PmtId.EndToEndId") || null,
        
        // Beneficiary Details
        beneficiaryName: getTextContent(firstTx, "Cdtr.Nm") || getTextContent(firstTx, "pacs:Cdtr.pacs:Nm") || null,
        beneficiaryAccount: getTextContent(firstTx, "Cdtr.Acct.Id.IBAN") || getTextContent(firstTx, "CdtrAcct.Id.IBAN") || null,
        
        rawParsed: parsed,
    };
}

/**
 * Build printable text for outward transaction analytics
 */
export function buildOutwardTransactionAnalyticsText(analytics, fileName = null) {
    if (!analytics) {
        return "NO ANALYTICS DATA AVAILABLE\n";
    }

    const safe = (v) =>
        v === undefined || v === null || v === "" ? "N/A" : String(v);

    const lines = [];

    lines.push("=================================================================");
    lines.push("           OUTWARD TRANSACTION ANALYTICS REPORT");
    lines.push("                  (Sent Messages)");
    lines.push("=================================================================");
    lines.push("");

    // Section 1: Sender Information
    lines.push("1. SENDER INFORMATION");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   Bank BIC              : ${safe(analytics.senderBankBic)}`);
    lines.push(`   Bank Name             : ${safe(analytics.senderBankName)}`);
    lines.push(`   Branch / Department   : ${safe(analytics.senderBranchDept)}`);
    lines.push("");

    // Section 2: Debit Account
    lines.push("2. DEBIT ACCOUNT");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   Account Number        : ${safe(analytics.debitAccountNumber)}`);
    lines.push(`   Customer Name         : ${safe(analytics.debitCustomerName)}`);
    lines.push("");

    // Section 3: Message Type & Amount
    lines.push("3. MESSAGE & AMOUNT");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   Message Type          : ${safe(analytics.messageType)}`);
    lines.push(`   Currency              : ${safe(analytics.currency)}`);
    lines.push(`   Amount                : ${safe(analytics.amount)}`);
    lines.push(`   Instructed Amount     : ${safe(analytics.InstAmt)}`);
    lines.push(`   Instructed Currency    : ${safe(analytics.InstCurr)}`);
    lines.push("");

    // Section 4: Posting Channel
    lines.push("4. POSTING CHANNEL & TRANSMISSION");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   Posting Channel       : ${safe(analytics.postingChannel)}`);
    lines.push(`   Transmission Time     : ${safe(analytics.transmissionTime)}`);
    lines.push("");

    // Section 5: Beneficiary Bank
    lines.push("5. BENEFICIARY BANK");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   BIC                   : ${safe(analytics.beneficiaryBankBic)}`);
    lines.push(`   Bank Name             : ${safe(analytics.beneficiaryBankName)}`);
    lines.push(`   Country               : ${safe(analytics.beneficiaryCountry)}`);
    lines.push("");

    // Section 6: Beneficiary Details
    lines.push("6. BENEFICIARY DETAILS");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   Name                  : ${safe(analytics.beneficiaryName)}`);
    lines.push(`   Account               : ${safe(analytics.beneficiaryAccount)}`);
    lines.push("");

    // Section 7: Intermediary Bank (if used)
    lines.push("7. INTERMEDIARY BANK");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   BIC                   : ${safe(analytics.intermediaryBankBic)}`);
    lines.push(`   Name                  : ${safe(analytics.intermediaryBankName)}`);
    lines.push("");

    // Section 8: Status & ACK
    lines.push("8. TRANSACTION STATUS");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   Transaction Status    : ${safe(analytics.transactionStatus)}`);
    lines.push(`   SWIFT ACK/NACK Status : ${safe(analytics.swiftAckStatus)}`);
    lines.push("");

    // Section 9: Conversion Info
    lines.push("9. MX/MT CONVERSION");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   Conversion Applied    : ${safe(analytics.mxMtConversionApplied)}`);
    lines.push("");

    // Section 10: Message IDs
    lines.push("10. MESSAGE IDENTIFIERS");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   Message ID            : ${safe(analytics.messageId)}`);
    lines.push(`   Instruction ID        : ${safe(analytics.instructionId)}`);
    lines.push(`   End-to-End ID         : ${safe(analytics.endToEndId)}`);
    lines.push("");

    lines.push("=================================================================");
    lines.push(`   FILE NAME             : ${safe(fileName)}`);
    lines.push(`   REPORT TIMESTAMP      : ${new Date().toISOString()}`);
    lines.push("=================================================================");
    lines.push("");

    return lines.join("\n");
}

/**
 * Generate outward transaction analytics report file
 */
export async function generateOutwardAnalyticsFile(mxXml, additionalContext = {}, options = {}) {
    const {
        outputDir = path.join(__dirname, "analytics_reports"),
        fileNamePrefix = "outward_analytics_",
    } = options;

    // 1) Extract analytics from the MX
    const analytics = await parseOutwardTransactionAnalytics(mxXml, additionalContext);

    // 2) Build file name based on Instruction ID or timestamp
    const safeInstrId =
        analytics && analytics.instructionId
            ? String(analytics.instructionId).replace(/[^A-Za-z0-9_\-]/g, "_")
            : `noInstrId_${Date.now()}`;

    const fileName = `${fileNamePrefix}${safeInstrId}.txt`;
    const filePath = path.join(outputDir, fileName);

    // 3) Build analytics report text with the filename
    const textContent = buildOutwardTransactionAnalyticsText(analytics, fileName);

    // 4) Ensure output directory exists
    await fs.promises.mkdir(outputDir, { recursive: true });

    // 5) Write to disk
    await fs.promises.writeFile(filePath, textContent, "utf8");

    return {
        filePath,
        fileName,
        textContent,
        analytics,
    };
}
