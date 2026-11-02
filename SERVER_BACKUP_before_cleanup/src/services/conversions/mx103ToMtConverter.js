// import xml2js from 'xml2js';
// import { pgConnectionConfig } from '../../utilities/pgConnectionConfig.js';

// // Helper function to format date YYMMDD
// const formatDateYYMMDD = (isoDateString) => {
//     if (!isoDateString || typeof isoDateString !== 'string') return null;
//     try {
//         const date = new Date(isoDateString.endsWith('Z') ? isoDateString : isoDateString + 'Z');
//         if (isNaN(date.getTime())) {
//             console.warn("Could not parse date:", isoDateString);
//             return null;
//         }
//         const year = date.getUTCFullYear().toString().slice(-2);
//         const month = (date.getUTCMonth() + 1).toString().padStart(2, '0');
//         const day = date.getUTCDate().toString().padStart(2, '0');
//         return `${year}${month}${day}`;
//     } catch (e) {
//         console.warn("Could not format date:", isoDateString, e);
//         return null;
//     }
// };

// // Helper function to format amount with comma decimal separator
// const formatAmount = (amountString) => {
//     if (amountString === null || amountString === undefined || amountString === '') return '0,00';
//     const numStr = String(amountString);
//     const cleanedStr = numStr.replace(/,/g, ''); // Remove existing commas if any
//     const num = parseFloat(cleanedStr);
//     if (isNaN(num)) return '0,00';
//     return num.toFixed(2).replace('.', ',');
// };

// // Helper function to safely get nested properties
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

// // Helper function to get attribute value
// const getAttribute = (obj, path, attrName, defaultValue = null) => {
//     const element = getNestedValue(obj, path, null);
//     if (typeof element === 'object' && element !== null && element.$ && element.$[attrName] !== undefined) {
//         return element.$[attrName];
//     }
//     return defaultValue;
// };

// // Helper function to get text content ('_') from an element node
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

// // Helper to extract specific item value from SplmtryData
// const getSupplementaryItemValue = (node, targetItemTp, expectedPlcAndNm = 'MT_HEADER_METADATA') => {
//     if (!node || !node.SplmtryData) return null;
//     const splmtryDataNode = Array.isArray(node.SplmtryData) ? node.SplmtryData[0] : node.SplmtryData; // Handle potential array

//     const plcAndNm = getTextContent(splmtryDataNode, 'PlcAndNm');
//     if (plcAndNm && plcAndNm.trim() === expectedPlcAndNm) {
//         const cntsNode = getNestedValue(splmtryDataNode, 'Envlp.Cnts');
//         if (cntsNode && cntsNode.Item) {
//             const items = Array.isArray(cntsNode.Item) ? cntsNode.Item : [cntsNode.Item];
//             for (const item of items) {
//                 const itemTp = getTextContent(item, 'Tp');
//                 if (itemTp && itemTp.trim() === targetItemTp) {
//                     const itemVal = getNestedValue(item, 'Val');
//                     const value = typeof itemVal === 'object' && itemVal !== null && itemVal._ !== undefined ? itemVal._ : itemVal;
//                     if (value !== null && String(value).trim() !== '') return String(value).trim();
//                 }
//             }
//         }
//     }
//     return null;
// };

// // Helper function to build Party Field (50K, 59)
// const buildPartyField = (tag, option, account, name, addressLines = []) => {
//     if (!name && !account && addressLines.length === 0) return '';
//     let fieldContent = '';
//     if (account) fieldContent += `/${account}\n`;
//     if (name) fieldContent += `${name}\n`;
//     addressLines.forEach(line => {
//         if (line && line.trim()) fieldContent += `${line.trim()}\n`;
//     });
//     const trimmedContent = fieldContent.trim();
//     return trimmedContent ? `:${tag}${option}:${trimmedContent}\n` : '';
// };

// // Helper function to build Agent Field (5XA options)
// const buildAgentField = (tag, option, bic, account, nameAddressLines = []) => {
//     if (!bic && !account && (!nameAddressLines || nameAddressLines.length === 0)) return '';

//     let fieldContent = '';
//     let finalOption = option;

//     if (bic) {
//         finalOption = 'A'; // Option A if BIC is present
//         fieldContent += `${bic}\n`;
//         if (account) fieldContent += `/${account}\n`;
//     } else if (account) {
//         fieldContent += `/${account}\n`;
//         if (nameAddressLines && nameAddressLines.length > 0) {
//             finalOption = 'D'; // Option D if Account and Name/Address
//             nameAddressLines.forEach(line => fieldContent += `${line.trim()}\n`);
//         } else {
//             // Option B for account only is not typical for these tags in MT103,
//             // but if it were, this is where it'd be handled.
//             // For 53, 56, 57, usually A or D.
//             // If only account, it might imply a different structure or an issue.
//             // For now, if only account, we might not form a valid MT103 field for these.
//             // Let's assume if no BIC, Name/Address is expected for D.
//             if (!nameAddressLines || nameAddressLines.length === 0) return ''; // Cannot form valid A or D
//         }
//     } else if (nameAddressLines && nameAddressLines.length > 0) {
//         finalOption = 'D'; // Option D if Name/Address only (no BIC, no Account)
//         nameAddressLines.forEach(line => fieldContent += `${line.trim()}\n`);
//     } else {
//         return ''; // Not enough info
//     }

//     const trimmedContent = fieldContent.trim();
//     return trimmedContent ? `:${tag}${finalOption}:${trimmedContent}\n` : '';
// };

// // Assume dbClient is a configured pg.Pool or pg.Client instance passed or available in scope
// // For example, you might pass it as an argument: export const mx103ToMtConverter = async (mx103Message, dbClient) => {
// async function savePacs008ToDb(pacs008Data, rawXml) {
//     const dbClient = pgConnectionConfig;
//     if (!dbClient) {
//         console.warn('Database client not available. Skipping database save for pacs.008.');
//         return;
//     }

//     const query = `
//         INSERT INTO pacs008_messages (
//             ah_biz_msg_idr, ah_msg_def_idr, ah_biz_svc, ah_cre_dt,
//             saa_sndr_ref, saa_msg_idr, saa_sndr_bic, saa_rcvr_bic,
//             grp_hdr_msg_id, grp_hdr_cre_dt_tm, grp_hdr_nb_of_txs, grp_hdr_sttlm_mtd,
//             instr_id, end_to_end_id, tx_id, uetr,
//             pmt_tp_inf_instr_prty, pmt_tp_inf_svc_lvl_cd, pmt_tp_inf_svc_lvl_prtry,
//             pmt_tp_inf_lcl_instrm_cd, pmt_tp_inf_lcl_instrm_prtry,
//             pmt_tp_inf_ctgy_purp_cd, pmt_tp_inf_ctgy_purp_prtry,
//             intr_bk_sttlm_amt, intr_bk_sttlm_ccy, intr_bk_sttlm_dt,
//             instd_amt, instd_ccy,
//             chrg_br, chrgs_inf,
//             instg_agt_bic, instg_agt_nm_adr, instg_agt_acct_id_othr, instg_agt_acct_id_iban,
//             instd_agt_bic, instd_agt_nm_adr, instd_agt_acct_id_othr, instd_agt_acct_id_iban,
//             dbtr_agt_bic, dbtr_agt_nm_adr, dbtr_agt_acct_id_othr, dbtr_agt_acct_id_iban,
//             cdtr_agt_bic, cdtr_agt_nm_adr, cdtr_agt_acct_id_othr, cdtr_agt_acct_id_iban,
//             intrmy_agt1_bic, intrmy_agt1_nm_adr, intrmy_agt1_acct_id_othr, intrmy_agt1_acct_id_iban,
//             prvs_instg_agts,
//             dbtr_nm, dbtr_pstl_adr, dbtr_id, dbtr_acct_id_othr, dbtr_acct_id_iban,
//             cdtr_nm, cdtr_pstl_adr, cdtr_id, cdtr_acct_id_othr, cdtr_acct_id_iban,
//             rmt_inf_ustrd, rmt_inf_strd, instr_for_nxt_agt, instr_for_cdtr_agt,
//             raw_xml, created_at
//         ) VALUES (
//             $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
//             $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29,
//             $30, $31, $32, $33, $34, $35, $36, $37, $38, $39, $40, $41, $42, $43,
//             $44, $45, $46, $47, $48, $49, $50, $51, $52, $53, $54, $55, $56, $57,
//             $58, $59, $60, $61, $62, $63, $64, $65, $66, NOW()
//         )
//         ON CONFLICT (grp_hdr_msg_id) DO NOTHING; 
//         -- Or ON CONFLICT (uetr) DO NOTHING; if UETR is guaranteed and unique for your inserts
//     `;
//     // Note: ON CONFLICT behavior might need adjustment based on your exact needs (e.g., DO UPDATE)

//     try {
//         await dbClient.query(query, [
//             pacs008Data.ah_biz_msg_idr, pacs008Data.ah_msg_def_idr, pacs008Data.ah_biz_svc, pacs008Data.ah_cre_dt,
//             pacs008Data.saa_sndr_ref, pacs008Data.saa_msg_idr, pacs008Data.saa_sndr_bic, pacs008Data.saa_rcvr_bic,
//             pacs008Data.grp_hdr_msg_id, pacs008Data.grp_hdr_cre_dt_tm, pacs008Data.grp_hdr_nb_of_txs, pacs008Data.grp_hdr_sttlm_mtd,
//             pacs008Data.instr_id, pacs008Data.end_to_end_id, pacs008Data.tx_id, pacs008Data.uetr,
//             pacs008Data.pmt_tp_inf_instr_prty, pacs008Data.pmt_tp_inf_svc_lvl_cd, pacs008Data.pmt_tp_inf_svc_lvl_prtry,
//             pacs008Data.pmt_tp_inf_lcl_instrm_cd, pacs008Data.pmt_tp_inf_lcl_instrm_prtry,
//             pacs008Data.pmt_tp_inf_ctgy_purp_cd, pacs008Data.pmt_tp_inf_ctgy_purp_prtry,
//             pacs008Data.intr_bk_sttlm_amt, pacs008Data.intr_bk_sttlm_ccy, pacs008Data.intr_bk_sttlm_dt,
//             pacs008Data.instd_amt, pacs008Data.instd_ccy,
//             pacs008Data.chrg_br, JSON.stringify(pacs008Data.chrgs_inf || null), // Ensure JSONB is stringified
//             pacs008Data.instg_agt_bic, JSON.stringify(pacs008Data.instg_agt_nm_adr || null), pacs008Data.instg_agt_acct_id_othr, pacs008Data.instg_agt_acct_id_iban,
//             pacs008Data.instd_agt_bic, JSON.stringify(pacs008Data.instd_agt_nm_adr || null), pacs008Data.instd_agt_acct_id_othr, pacs008Data.instd_agt_acct_id_iban,
//             pacs008Data.dbtr_agt_bic, JSON.stringify(pacs008Data.dbtr_agt_nm_adr || null), pacs008Data.dbtr_agt_acct_id_othr, pacs008Data.dbtr_agt_acct_id_iban,
//             pacs008Data.cdtr_agt_bic, JSON.stringify(pacs008Data.cdtr_agt_nm_adr || null), pacs008Data.cdtr_agt_acct_id_othr, pacs008Data.cdtr_agt_acct_id_iban,
//             pacs008Data.intrmy_agt1_bic, JSON.stringify(pacs008Data.intrmy_agt1_nm_adr || null), pacs008Data.intrmy_agt1_acct_id_othr, pacs008Data.intrmy_agt1_acct_id_iban,
//             JSON.stringify(pacs008Data.prvs_instg_agts || null),
//             pacs008Data.dbtr_nm, JSON.stringify(pacs008Data.dbtr_pstl_adr || null), JSON.stringify(pacs008Data.dbtr_id || null), pacs008Data.dbtr_acct_id_othr, pacs008Data.dbtr_acct_id_iban,
//             pacs008Data.cdtr_nm, JSON.stringify(pacs008Data.cdtr_pstl_adr || null), JSON.stringify(pacs008Data.cdtr_id || null), pacs008Data.cdtr_acct_id_othr, pacs008Data.cdtr_acct_id_iban,
//             pacs008Data.rmt_inf_ustrd, JSON.stringify(pacs008Data.rmt_inf_strd || null), pacs008Data.instr_for_nxt_agt, pacs008Data.instr_for_cdtr_agt,
//             rawXml
//         ]);
//         console.log('pacs.008 message saved to database with GrpHdr.MsgId:', pacs008Data.grp_hdr_msg_id);
//     } catch (dbError) {
//         console.error('Error saving pacs.008 message to database:', dbError.stack);
//         // Decide if this error should propagate or just be logged
//     }
// }

// export const mx103ToMtConverter = async (mx103Message) => {
//     let finalUniqueIdentifier; // Ensure it's declared to be accessible in catch block
//     try {
//         const parser = new xml2js.Parser({
//             explicitArray: false,
//             tagNameProcessors: [xml2js.processors.stripPrefix],
//             attrNameProcessors: [xml2js.processors.stripPrefix],
//         });
//         const result = await parser.parseStringPromise(mx103Message);

//         const dataPDU = result.DataPDU;
//         if (!dataPDU) throw new Error('Invalid MX message: Missing Saa:DataPDU root element');

//         const saaHeaderNode = dataPDU.Header;
//         const bodyNode = dataPDU.Body;
//         if (!saaHeaderNode || !bodyNode) throw new Error('Invalid MX message: Missing Saa:Header or Saa:Body');

//         const appHdr = bodyNode.AppHdr;
//         const pacsDoc = bodyNode.Document;
//         if (!appHdr) throw new Error('Invalid MX message: Missing AppHdr');
//         if (!pacsDoc || !pacsDoc.FIToFICstmrCdtTrf) throw new Error('Invalid MX message: Missing Document or FIToFICstmrCdtTrf');

//         const creditTransfer = pacsDoc.FIToFICstmrCdtTrf;
//         const paymentInfo = creditTransfer.CdtTrfTxInf;
//         if (!paymentInfo) throw new Error('Invalid MX message: Missing CdtTrfTxInf');

//         // --- Calculate allInstrInf (for MT :72: and DB instr_for_nxt_agt) BEFORE pacs008DataForDb ---
//         let allInstrInf = [];
//         let instrForNxtAgtElementsForDb = getNestedValue(paymentInfo, 'InstrForNxtAgt', []);
//         instrForNxtAgtElementsForDb = Array.isArray(instrForNxtAgtElementsForDb) ? instrForNxtAgtElementsForDb : (instrForNxtAgtElementsForDb ? [instrForNxtAgtElementsForDb] : []);
//         instrForNxtAgtElementsForDb.forEach(instrElem => {
//             const instrInfContent = getTextContent(instrElem, 'InstrInf');
//             if (instrInfContent) {
//                 allInstrInf.push(instrInfContent.trim());
//             }
//         });
//         const instrForNxtAgtValueForDb = allInstrInf.length > 0 ? allInstrInf.join(' ') : null;
//         // --- End of allInstrInf calculation ---

//         // --- Prepare data for database insertion ---
//         const pacs008DataForDb = {
//             ah_biz_msg_idr: getTextContent(appHdr, 'BizMsgIdr'),
//             ah_msg_def_idr: getTextContent(appHdr, 'MsgDefIdr'),
//             ah_biz_svc: getTextContent(appHdr, 'BizSvc'),
//             ah_cre_dt: getTextContent(appHdr, 'CreDt') ? new Date(getTextContent(appHdr, 'CreDt')) : null,
//             saa_sndr_ref: getTextContent(saaHeaderNode, 'Message.SenderReference'),
//             saa_msg_idr: getTextContent(saaHeaderNode, 'Message.MessageIdentifier'),
//             saa_sndr_bic: getNestedValue(saaHeaderNode, 'Message.Sender.FullName.X1'),
//             saa_rcvr_bic: getNestedValue(saaHeaderNode, 'Message.Receiver.FullName.X1'),
//             grp_hdr_msg_id: getTextContent(creditTransfer, 'GrpHdr.MsgId'),
//             grp_hdr_cre_dt_tm: getTextContent(creditTransfer, 'GrpHdr.CreDtTm') ? new Date(getTextContent(creditTransfer, 'GrpHdr.CreDtTm')) : null,
//             grp_hdr_nb_of_txs: parseInt(getTextContent(creditTransfer, 'GrpHdr.NbOfTxs'), 10) || null,
//             grp_hdr_sttlm_mtd: getTextContent(creditTransfer, 'GrpHdr.SttlmInf.SttlmMtd'),
//             instr_id: getTextContent(paymentInfo, 'PmtId.InstrId'),
//             end_to_end_id: getTextContent(paymentInfo, 'PmtId.EndToEndId'),
//             tx_id: getTextContent(paymentInfo, 'PmtId.TxId'),
//             uetr: getTextContent(paymentInfo, 'PmtId.UETR'),
//             pmt_tp_inf_instr_prty: getTextContent(paymentInfo, 'PmtTpInf.InstrPrty.Cd'),
//             pmt_tp_inf_svc_lvl_cd: getTextContent(paymentInfo, 'PmtTpInf.SvcLvl.Cd'),
//             pmt_tp_inf_svc_lvl_prtry: getTextContent(paymentInfo, 'PmtTpInf.SvcLvl.Prtry'),
//             pmt_tp_inf_lcl_instrm_cd: getTextContent(paymentInfo, 'PmtTpInf.LclInstrm.Cd'),
//             pmt_tp_inf_lcl_instrm_prtry: getTextContent(paymentInfo, 'PmtTpInf.LclInstrm.Prtry'),
//             pmt_tp_inf_ctgy_purp_cd: getTextContent(paymentInfo, 'PmtTpInf.CtgyPurp.Cd'),
//             pmt_tp_inf_ctgy_purp_prtry: getTextContent(paymentInfo, 'PmtTpInf.CtgyPurp.Prtry'),
//             intr_bk_sttlm_amt: parseFloat(getTextContent(paymentInfo, 'IntrBkSttlmAmt')) || null,
//             intr_bk_sttlm_ccy: getAttribute(paymentInfo, 'IntrBkSttlmAmt', 'Ccy'),
//             intr_bk_sttlm_dt: getTextContent(paymentInfo, 'IntrBkSttlmDt'), // Stays as YYYY-MM-DD string
//             instd_amt: parseFloat(getTextContent(paymentInfo, 'InstdAmt')) || null,
//             instd_ccy: getAttribute(paymentInfo, 'InstdAmt', 'Ccy'),
//             chrg_br: getTextContent(paymentInfo, 'ChrgBr'),
//             chrgs_inf: getNestedValue(paymentInfo, 'ChrgsInf'), // Will be stringified for DB
//             instg_agt_bic: getTextContent(paymentInfo, 'InstgAgt.FinInstnId.BICFI'),
//             instg_agt_nm_adr: getNestedValue(paymentInfo, 'InstgAgt.FinInstnId.NmAndAdr'),
//             instg_agt_acct_id_othr: getTextContent(paymentInfo, 'InstgAgtAcct.Id.Othr.Id'),
//             instg_agt_acct_id_iban: getTextContent(paymentInfo, 'InstgAgtAcct.Id.IBAN'),
//             instd_agt_bic: getTextContent(paymentInfo, 'InstdAgt.FinInstnId.BICFI'),
//             instd_agt_nm_adr: getNestedValue(paymentInfo, 'InstdAgt.FinInstnId.NmAndAdr'),
//             instd_agt_acct_id_othr: getTextContent(paymentInfo, 'InstdAgtAcct.Id.Othr.Id'),
//             instd_agt_acct_id_iban: getTextContent(paymentInfo, 'InstdAgtAcct.Id.IBAN'),
//             dbtr_agt_bic: getTextContent(paymentInfo, 'DbtrAgt.FinInstnId.BICFI'),
//             dbtr_agt_nm_adr: getNestedValue(paymentInfo, 'DbtrAgt.FinInstnId.NmAndAdr'),
//             dbtr_agt_acct_id_othr: getTextContent(paymentInfo, 'DbtrAgtAcct.Id.Othr.Id'),
//             dbtr_agt_acct_id_iban: getTextContent(paymentInfo, 'DbtrAgtAcct.Id.IBAN'),
//             cdtr_agt_bic: getTextContent(paymentInfo, 'CdtrAgt.FinInstnId.BICFI'),
//             cdtr_agt_nm_adr: getNestedValue(paymentInfo, 'CdtrAgt.FinInstnId.NmAndAdr'),
//             cdtr_agt_acct_id_othr: getTextContent(paymentInfo, 'CdtrAgtAcct.Id.Othr.Id'),
//             cdtr_agt_acct_id_iban: getTextContent(paymentInfo, 'CdtrAgtAcct.Id.IBAN'),
//             intrmy_agt1_bic: getTextContent(paymentInfo, 'IntrmyAgt1.FinInstnId.BICFI'),
//             intrmy_agt1_nm_adr: getNestedValue(paymentInfo, 'IntrmyAgt1.FinInstnId.NmAndAdr'),
//             intrmy_agt1_acct_id_othr: getTextContent(paymentInfo, 'IntrmyAgt1Acct.Id.Othr.Id'),
//             intrmy_agt1_acct_id_iban: getTextContent(paymentInfo, 'IntrmyAgt1Acct.Id.IBAN'),
//             prvs_instg_agts: getNestedValue(paymentInfo, 'PrvsInstgAgt'), // Array of previous instructing agents
//             dbtr_nm: getTextContent(paymentInfo, 'Dbtr.Nm'),
//             dbtr_pstl_adr: getNestedValue(paymentInfo, 'Dbtr.PstlAdr'),
//             dbtr_id: getNestedValue(paymentInfo, 'Dbtr.Id'),
//             dbtr_acct_id_othr: getTextContent(paymentInfo, 'DbtrAcct.Id.Othr.Id'),
//             dbtr_acct_id_iban: getTextContent(paymentInfo, 'DbtrAcct.Id.IBAN'),
//             cdtr_nm: getTextContent(paymentInfo, 'Cdtr.Nm'),
//             cdtr_pstl_adr: getNestedValue(paymentInfo, 'Cdtr.PstlAdr'),
//             cdtr_id: getNestedValue(paymentInfo, 'Cdtr.Id'),
//             cdtr_acct_id_othr: getTextContent(paymentInfo, 'CdtrAcct.Id.Othr.Id'),
//             cdtr_acct_id_iban: getTextContent(paymentInfo, 'CdtrAcct.Id.IBAN'),
//             rmt_inf_ustrd: Array.isArray(getNestedValue(paymentInfo, 'RmtInf.Ustrd')) ? getNestedValue(paymentInfo, 'RmtInf.Ustrd').join('\n') : getTextContent(paymentInfo, 'RmtInf.Ustrd'),
//             rmt_inf_strd: getNestedValue(paymentInfo, 'RmtInf.Strd'),
//             instr_for_nxt_agt: instrForNxtAgtValueForDb,
//             instr_for_cdtr_agt: getTextContent(paymentInfo, 'InstrForCdtrAgt.InstrInf'), // Assuming single line
//         };

//         // Asynchronously save to DB, but don't let it block the MT conversion response
//         savePacs008ToDb(pacs008DataForDb, mx103Message).catch(err => {
//             console.error("Background DB save for pacs.008 failed:", err);
//         });

//         // --- MT Block 3 (User Header Block) ---
//         let block3 = '';
//         const uetr = getTextContent(paymentInfo, 'PmtId.UETR');
//         if (uetr) {
//             block3 += `{121:${uetr}}`;
//         }

//         // --- MT Block 1 & 2 ---
//         let block1 = getSupplementaryItemValue(appHdr, 'OriginalBlock1') ||
//             `F01${getNestedValue(saaHeaderNode, 'Message.Sender.FullName.X1', 'SENDERBICXXXX').padEnd(12, 'X')}0000000000`;
//         let block2InputType = getSupplementaryItemValue(appHdr, 'OriginalBlock2InputType') || 'I'; // Default to Input type 'I'
//         let block2 = getSupplementaryItemValue(appHdr, 'OriginalBlock2') || // Try to get the full original block 2
//             `I103${getNestedValue(saaHeaderNode, 'Message.Receiver.FullName.X1', 'RECEIVERBICXX').padEnd(12, 'X')}N`;

//         // --- MT Block 4 ---
//         let block4 = '\n';

//         // :20: Sender's Reference
//         block4 += `:20:${getTextContent(paymentInfo, 'PmtId.InstrId', 'UNKNOWNREF')}\n`;

//         // :23B: Bank Operation Code
//         let boc = getTextContent(paymentInfo, 'PmtTpInf.SvcLvl.Prtry');
//         if (!boc) {
//             const svcLvlCd = getTextContent(paymentInfo, 'PmtTpInf.SvcLvl.Cd');
//             if (svcLvlCd === 'G001' || svcLvlCd === 'CRED') boc = 'CRED'; // Example mapping for G001
//             // Add more mappings from SvcLvl.Cd to 23B codes if needed
//         }
//         if (boc) block4 += `:23B:${boc.substring(0, 4)}\n`; // Max 4 chars for 23B

//         // :23E: Instruction Code
//         const instrCd = getTextContent(paymentInfo, 'PmtTpInf.LclInstrm.Prtry');
//         if (instrCd) block4 += `:23E:${instrCd}\n`;

//         // :26T: Transaction Type Code
//         const txTpCd = getTextContent(paymentInfo, 'PmtTpInf.CtgyPurp.Prtry') || getTextContent(paymentInfo, 'PmtTpInf.CtgyPurp.Cd');
//         if (txTpCd) block4 += `:26T:${txTpCd}\n`;

//         // :32A: Value Date, Currency, Amount
//         const valDate = formatDateYYMMDD(getTextContent(paymentInfo, 'IntrBkSttlmDt'));
//         const sttlmCcy = getAttribute(paymentInfo, 'IntrBkSttlmAmt', 'Ccy');
//         const sttlmAmt = formatAmount(getTextContent(paymentInfo, 'IntrBkSttlmAmt'));
//         if (valDate && sttlmCcy && sttlmAmt) {
//             block4 += `:32A:${valDate}${sttlmCcy}${sttlmAmt}\n`;
//         }

//         // :33B: Currency/Instructed Amount
//         const instdCcy = getAttribute(paymentInfo, 'InstdAmt', 'Ccy');
//         const instdAmt = formatAmount(getTextContent(paymentInfo, 'InstdAmt'));
//         if (instdCcy && instdAmt) {
//             block4 += `:33B:${instdCcy}${instdAmt}\n`;
//         }

//         // :50K: Ordering Customer
//         // Corrected path: Debtor's account is in Dbtr.Acct, not DbtrAcct (which is related to DbtrAgt)
//         const dbtrAcct = getTextContent(paymentInfo, 'Dbtr.Acct.Id.Othr.Id') || getTextContent(paymentInfo, 'Dbtr.Acct.Id.IBAN');
//         const dbtrName = getTextContent(paymentInfo, 'Dbtr.Nm');
//         let dbtrAdrLines = getNestedValue(paymentInfo, 'Dbtr.PstlAdr.AdrLine', []);
//         dbtrAdrLines = Array.isArray(dbtrAdrLines) ? dbtrAdrLines : (dbtrAdrLines ? [dbtrAdrLines] : []);
//         block4 += buildPartyField('50', 'K', dbtrAcct, dbtrName, dbtrAdrLines);

//         // :52A/D: Ordering Institution (Debtor Agent)
//         const dbtrAgtBIC = getTextContent(paymentInfo, 'DbtrAgt.FinInstnId.BICFI'); // BIC from DbtrAgt
//         const dbtrAgtAcct = getTextContent(paymentInfo, 'DbtrAgtAcct.Id.Othr.Id'); // Account from DbtrAgtAcct (sibling of DbtrAgt)
//         const dbtrAgtNm = getTextContent(paymentInfo, 'DbtrAgt.FinInstnId.NmAndAdr.Nm');
//         let dbtrAgtAdrLines = getNestedValue(paymentInfo, 'DbtrAgt.FinInstnId.NmAndAdr.AdrLine', []);
//         dbtrAgtAdrLines = Array.isArray(dbtrAgtAdrLines) ? dbtrAgtAdrLines : (dbtrAgtAdrLines ? [dbtrAgtAdrLines] : []);
//         block4 += buildAgentField('52', 'A', dbtrAgtBIC, dbtrAgtAcct, dbtrAgtNm ? [dbtrAgtNm, ...dbtrAgtAdrLines] : dbtrAgtAdrLines);

//         // :53A: Sender's Correspondent
//         const instgAgtBIC = getTextContent(paymentInfo, 'InstgAgt.FinInstnId.BICFI'); // Instructing Agent in pacs.008
//         const instgAgtAcct = getTextContent(paymentInfo, 'InstgAgtAcct.Id.Othr.Id'); // Account from InstgAgtAcct
//         block4 += buildAgentField('53', 'A', instgAgtBIC, instgAgtAcct);

//         // :56A: Intermediary Institution
//         const intrmyAgt1BIC = getTextContent(paymentInfo, 'IntrmyAgt1.FinInstnId.BICFI');
//         const intrmyAgt1Acct = getTextContent(paymentInfo, 'IntrmyAgt1Acct.Id.Othr.Id'); // Get account if present
//         const intrmyAgt1Name = getTextContent(paymentInfo, 'IntrmyAgt1.FinInstnId.NmAndAdr.Nm');
//         let intrmyAgt1AdrLines = getNestedValue(paymentInfo, 'IntrmyAgt1.FinInstnId.NmAndAdr.AdrLine', []);
//         intrmyAgt1AdrLines = Array.isArray(intrmyAgt1AdrLines) ? intrmyAgt1AdrLines : (intrmyAgt1AdrLines ? [intrmyAgt1AdrLines] : []);
//         const intrmyAgt1NameAndAdr = intrmyAgt1Name ? [intrmyAgt1Name, ...intrmyAgt1AdrLines] : intrmyAgt1AdrLines;
//         block4 += buildAgentField('56', 'A', intrmyAgt1BIC, intrmyAgt1Acct, intrmyAgt1NameAndAdr); // Default to 'A' if BIC, allow 'D' if no BIC

//         // :57A: Account With Institution
//         const cdtrAgtBIC = getTextContent(paymentInfo, 'CdtrAgt.FinInstnId.BICFI');
//         const cdtrAgtAcct = getTextContent(paymentInfo, 'CdtrAgtAcct.Id.Othr.Id'); // Account from CdtrAgtAcct
//         const cdtrAgtName = getTextContent(paymentInfo, 'CdtrAgt.FinInstnId.NmAndAdr.Nm');
//         let cdtrAgtAdrLines = getNestedValue(paymentInfo, 'CdtrAgt.FinInstnId.NmAndAdr.AdrLine', []);
//         cdtrAgtAdrLines = Array.isArray(cdtrAgtAdrLines) ? cdtrAgtAdrLines : (cdtrAgtAdrLines ? [cdtrAgtAdrLines] : []);
//         const cdtrAgtNameAndAdr = cdtrAgtName ? [cdtrAgtName, ...cdtrAgtAdrLines] : cdtrAgtAdrLines;
//         block4 += buildAgentField('57', 'A', cdtrAgtBIC, cdtrAgtAcct, cdtrAgtNameAndAdr); // Default to 'A' if BIC, allow 'D' if no BIC
//         // :59: Beneficiary Customer (No option letter or /A for BIC)
//         // Corrected path: Creditor's account is in Cdtr.Acct, not CdtrAcct (which is related to CdtrAgt)
//         const cdtrAcct = getTextContent(paymentInfo, 'Cdtr.Acct.Id.Othr.Id') || getTextContent(paymentInfo, 'Cdtr.Acct.Id.IBAN');
//         const cdtrName = getTextContent(paymentInfo, 'Cdtr.Nm');
//         let cdtrAdrLines = getNestedValue(paymentInfo, 'Cdtr.PstlAdr.AdrLine', []);
//         cdtrAdrLines = Array.isArray(cdtrAdrLines) ? cdtrAdrLines : (cdtrAdrLines ? [cdtrAdrLines] : []);
//         // For :59: (no option letter), account must be present if name/address is multi-line.
//         // If only name/address, it's usually one line.
//         // If BIC were present for Beneficiary (not typical for :59: in MT103, more for :59A:), logic would differ.
//         // For simplicity, using no option letter.
//         block4 += buildPartyField('59', '', cdtrAcct, cdtrName, cdtrAdrLines);


//         // :71A: Details of Charges
//         const chrgBr = getTextContent(paymentInfo, 'ChrgBr');
//         if (chrgBr) {
//             let mtChrgBr = chrgBr; // Default to MX value if no mapping found
//             if (chrgBr === 'SHAR') mtChrgBr = 'SHA';
//             else if (chrgBr === 'DEBT') mtChrgBr = 'OUR';
//             else if (chrgBr === 'CRED') mtChrgBr = 'BEN';
//             block4 += `:71A:${mtChrgBr}\n`;
//         }

//         // :71F: Sender's Charges
//         let chargesInfos = getNestedValue(paymentInfo, 'ChrgsInf', []);
//         chargesInfos = Array.isArray(chargesInfos) ? chargesInfos : (chargesInfos ? [chargesInfos] : []);
//         chargesInfos.forEach(charge => {
//             const chrgsInfAmt = getTextContent(charge, 'Amt');
//             const chrgsInfCcy = getAttribute(charge, 'Amt', 'Ccy');
//             if (chrgsInfAmt !== null && chrgsInfCcy) { // Allow 0 amount
//                 block4 += `:71F:${chrgsInfCcy}${formatAmount(chrgsInfAmt)}\n`;
//             }
//         });


//         // :70: Remittance Information
//         const rmtInfUstrd = getNestedValue(paymentInfo, 'RmtInf.Ustrd', []); // Assuming Ustrd can be an array or single string
//         const rmtInfLines = Array.isArray(rmtInfUstrd) ? rmtInfUstrd : (rmtInfUstrd ? [rmtInfUstrd] : []);
//         if (rmtInfLines.length > 0) {
//             // MT70 can have up to 4 lines of 35 chars.
//             // This basic mapping joins them. Further formatting might be needed.
//             block4 += `:70:${rmtInfLines.join('\n').substring(0, 140)}\n`; // Max 4*35 = 140 chars
//         }

//         // :72: Sender to Receiver Information
//         const instrForCdtrAgtInfo = getTextContent(paymentInfo, 'InstrForCdtrAgt.InstrInf');
//         if (instrForCdtrAgtInfo) {
//             // The mt103ToMxConverter joins lines with space. For round trip, we use the string as is.
//             // MT72 has line length limits and specific formatting (e.g. /CODE/).
//             // This basic round trip will place the (potentially joined) string into :72:.
//             // For perfect formatting, more complex parsing/splitting would be needed if the original :72: was multi-line with codes.
//             let field72Content = instrForCdtrAgtInfo;
//             const maxLineLength = 35;
//             const maxLines = 6; // Max lines for :72:
//             // Simple split by newline if present, then ensure constraints.
//             // This is a basic handling. Real :72: can be more complex.
//             const lines = field72Content.split('\n').slice(0, maxLines).map(line => line.substring(0, maxLineLength));
//             field72Content = lines.join('\n');
//             if (field72Content.trim()) block4 += `:72:${field72Content.trim()}\n`;
//         }

//         const mt103 = `{1:${block1}}{2:${block2}}${block3 ? `{3:${block3}}` : ''}{4:${block4.trimEnd()}\n-}`;

//         // Determine the uniqueIdentifier for the return object
//         // Corrected path for debtor account for uniqueIdentifier
//         const debtorIbanAccount = getTextContent(paymentInfo, 'Dbtr.Acct.Id.IBAN');
//         const debtorOtherAccount = getTextContent(paymentInfo, 'Dbtr.Acct.Id.Othr.Id');

//         if (debtorIbanAccount) {
//             finalUniqueIdentifier = debtorIbanAccount;
//         } else if (debtorOtherAccount) {
//             finalUniqueIdentifier = debtorOtherAccount;
//         } else {
//             // Fallback to Instruction ID if no debtor account is found
//             finalUniqueIdentifier = getTextContent(paymentInfo, 'PmtId.InstrId', 'UNKNOWN_ID');
//         }

//         return {
//             message: mt103,
//             uniqueIdentifier: finalUniqueIdentifier,
//             convertedFrom: 'MX103',
//             convertedTo: 'MT103',
//             status: 'success',
//             error: null
//         };

//     } catch (error) {
//         console.error(`Failed to convert MX pacs.008 (SAA) to MT103: ${error.message}`, error.stack);
//         return {
//             message: null,
//             convertedFrom: 'MX103',
//             uniqueIdentifier: finalUniqueIdentifier,
//             convertedTo: 'MT103',
//             status: 'failed',
//             error: `MX (SAA) to MT103 Conversion Error: ${error.message}`
//         };
//     }
// }



import xml2js from 'xml2js';
import { pgConnectionConfig } from '../../utilities/pgConnectionConfig.js';

// Helper to format date from YYMMDD to ISO format YYYY-MM-DD
const formatDateFromMT = (mtDate) => {
    if (!mtDate || mtDate.length !== 6) return null;
    try {
        const yy = parseInt(mtDate.substring(0, 2), 10);
        const mm = mtDate.substring(2, 4);
        const dd = mtDate.substring(4, 6);
        const century = yy > 50 ? 1900 : 2000; // Assuming dates > 50 are 19xx, < 50 are 20xx
        const fullYear = century + yy;
        return `${fullYear}-${mm}-${dd}`;
    } catch (e) {
        console.warn("Could not format MT date:", mtDate);
        return null;
    }
};

// Helper to parse amount (comma decimal separator to standard format)
const parseAmount = (amountString) => {
    if (!amountString) return null;
    const cleaned = String(amountString).replace(',', '.');
    return parseFloat(cleaned);
};

// Helper to extract MT field value
const extractMTField = (mtBlock4, fieldTag) => {
    const regex = new RegExp(`:${fieldTag}([A-Z])?:(.+?)(?=:[0-9]{2}[A-Z]:|$)`, 's');
    const match = mtBlock4.match(regex);
    return match ? match[2].trim() : null;
};

// Helper to parse party field (50K, 59)
const parsePartyField = (fieldContent) => {
    const lines = fieldContent.trim().split('\n');
    let account = null;
    let name = null;
    let addressLines = [];

    if (lines.length > 0) {
        // First line might be account (starts with /)
        if (lines[0].startsWith('/')) {
            account = lines[0].substring(1).trim();
            lines.shift();
        }
        // Next line is typically name
        if (lines.length > 0 && !lines[0].startsWith('/')) {
            name = lines.shift().trim();
        }
        // Remaining lines are address
        addressLines = lines.map(l => l.trim()).filter(l => l);
    }

    return { account, name, addressLines };
};

// Helper to parse agent field (52, 53, 56, 57)
const parseAgentField = (fieldContent) => {
    const lines = fieldContent.trim().split('\n');
    let bic = null;
    let account = null;
    let name = null;
    let addressLines = [];

    if (lines.length > 0) {
        const firstLine = lines[0].trim();
        // If first line is 8-11 chars and no /, it's likely a BIC
        if (!firstLine.startsWith('/') && (firstLine.length === 8 || firstLine.length === 11)) {
            bic = firstLine;
            lines.shift();
        }
        // Check for account (starts with /)
        if (lines.length > 0 && lines[0].startsWith('/')) {
            account = lines.shift().substring(1).trim();
        }
        // Remaining lines are name and address
        if (lines.length > 0) {
            name = lines.shift().trim();
            addressLines = lines.map(l => l.trim()).filter(l => l);
        }
    }

    return { bic, account, name, addressLines };
};

// Helper to build XML structure
const buildXmlElement = (tag, value, attributes = {}) => {
    if (!value && Object.keys(attributes).length === 0) return '';
    
    let attrStr = '';
    Object.entries(attributes).forEach(([key, val]) => {
        if (val) attrStr += ` ${key}="${val}"`;
    });
    
    return `<${tag}${attrStr}>${value || ''}</${tag}>`;
};

// Save pacs.008 to database
async function saveMt103ToDb(pacs008Data, rawXml) {
    const dbClient = pgConnectionConfig;
    if (!dbClient) {
        console.warn('Database client not available. Skipping database save.');
        return;
    }

    const query = `
        INSERT INTO pacs008_messages (
            grp_hdr_msg_id, grp_hdr_cre_dt_tm, grp_hdr_nb_of_txs,
            instr_id, end_to_end_id, tx_id,
            intr_bk_sttlm_amt, intr_bk_sttlm_ccy, intr_bk_sttlm_dt,
            instd_amt, instd_ccy,
            dbtr_nm, dbtr_acct_id_iban, dbtr_acct_id_othr,
            cdtr_nm, cdtr_acct_id_iban, cdtr_acct_id_othr,
            dbtr_agt_bic, cdtr_agt_bic,
            chrg_br, rmt_inf_ustrd,
            raw_xml, created_at
        ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
            $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, NOW()
        )
        ON CONFLICT (grp_hdr_msg_id) DO NOTHING
    `;

    try {
        await dbClient.query(query, [
            pacs008Data.grp_hdr_msg_id,
            pacs008Data.grp_hdr_cre_dt_tm,
            pacs008Data.grp_hdr_nb_of_txs || 1,
            pacs008Data.instr_id,
            pacs008Data.end_to_end_id,
            pacs008Data.tx_id,
            pacs008Data.intr_bk_sttlm_amt,
            pacs008Data.intr_bk_sttlm_ccy,
            pacs008Data.intr_bk_sttlm_dt,
            pacs008Data.instd_amt,
            pacs008Data.instd_ccy,
            pacs008Data.dbtr_nm,
            pacs008Data.dbtr_acct_id_iban,
            pacs008Data.dbtr_acct_id_othr,
            pacs008Data.cdtr_nm,
            pacs008Data.cdtr_acct_id_iban,
            pacs008Data.cdtr_acct_id_othr,
            pacs008Data.dbtr_agt_bic,
            pacs008Data.cdtr_agt_bic,
            pacs008Data.chrg_br,
            pacs008Data.rmt_inf_ustrd,
            rawXml,
        ]);
        console.log('MT103 converted to pacs.008 and saved to database:', pacs008Data.grp_hdr_msg_id);
    } catch (dbError) {
        console.error('Error saving MT103 conversion to database:', dbError.stack);
    }
}

export const mt103ToMxConverter = async (mt103Message) => {
    let finalUniqueIdentifier = 'UNKNOWN_ID';

    try {
        // Parse MT103 blocks
        const block1Match = mt103Message.match(/{1:([^}]+)}/);
        const block2Match = mt103Message.match(/{2:([^}]+)}/);
        const block3Match = mt103Message.match(/{3:([^}]+)}/);
        const block4Match = mt103Message.match(/{4:([\s\S]+?)\n-}/);

        if (!block4Match) throw new Error('Invalid MT103: Missing Block 4');

        const block1 = block1Match ? block1Match[1] : '';
        const block2 = block2Match ? block2Match[1] : '';
        const block3 = block3Match ? block3Match[1] : '';
        const block4 = block4Match ? block4Match[1] : '';

        // Extract sender and receiver from Block 1 & 2
        const senderBic = block1.substring(5, 13).trim();
        const receiverBic = block2.substring(8, 16).trim();

        // Extract MT fields from Block 4
        const field20 = extractMTField(block4, '20'); // Sender's Reference (Instruction ID)
        const field23b = extractMTField(block4, '23B'); // Bank Operation Code
        const field32a = extractMTField(block4, '32A'); // Value Date, Currency, Amount
        const field33b = extractMTField(block4, '33B'); // Currency, Instructed Amount
        const field50k = extractMTField(block4, '50K'); // Ordering Customer
        const field52a = extractMTField(block4, '52[A-Z]'); // Ordering Institution
        const field57a = extractMTField(block4, '57[A-Z]'); // Account With Institution
        const field59 = extractMTField(block4, '59'); // Beneficiary
        const field71a = extractMTField(block4, '71A'); // Charges
        const field70 = extractMTField(block4, '70'); // Remittance Information

        // Parse field 32A (YYMMDDCCCAMOUNT)
        let settlementDate = null;
        let settlementCurrency = null;
        let settlementAmount = null;

        if (field32a && field32a.length >= 10) {
            settlementDate = formatDateFromMT(field32a.substring(0, 6));
            settlementCurrency = field32a.substring(6, 9);
            settlementAmount = parseAmount(field32a.substring(9));
        }

        // Parse field 33B (CCCAMOUNT)
        let instructedCurrency = null;
        let instructedAmount = null;

        if (field33b && field33b.length >= 3) {
            instructedCurrency = field33b.substring(0, 3);
            instructedAmount = parseAmount(field33b.substring(3));
        }

        // Parse party fields
        const debtor = field50k ? parsePartyField(field50k) : {};
        const creditor = field59 ? parsePartyField(field59) : {};
        const dbtrAgt = field52a ? parseAgentField(field52a) : {};
        const cdtrAgt = field57a ? parseAgentField(field57a) : {};

        // Map MT charges to pacs.008 format
        let chargeBearerCode = null;
        if (field71a) {
            if (field71a === 'OUR') chargeBearerCode = 'DEBT';
            else if (field71a === 'BEN') chargeBearerCode = 'CRED';
            else if (field71a === 'SHA') chargeBearerCode = 'SHAR';
        }

        // Prepare data for database
        const pacs008Data = {
            grp_hdr_msg_id: `MSG-${Date.now()}`, // Generate new message ID
            grp_hdr_cre_dt_tm: new Date().toISOString(),
            grp_hdr_nb_of_txs: 1,
            instr_id: field20 || 'UNKNOWN',
            end_to_end_id: field20 || 'UNKNOWN',
            tx_id: field20 || 'UNKNOWN',
            intr_bk_sttlm_amt: settlementAmount,
            intr_bk_sttlm_ccy: settlementCurrency,
            intr_bk_sttlm_dt: settlementDate,
            instd_amt: instructedAmount,
            instd_ccy: instructedCurrency,
            dbtr_nm: debtor.name,
            dbtr_acct_id_iban: debtor.account,
            dbtr_acct_id_othr: debtor.account,
            cdtr_nm: creditor.name,
            cdtr_acct_id_iban: creditor.account,
            cdtr_acct_id_othr: creditor.account,
            dbtr_agt_bic: dbtrAgt.bic || senderBic,
            cdtr_agt_bic: cdtrAgt.bic || receiverBic,
            chrg_br: chargeBearerCode || 'SHAR',
            rmt_inf_ustrd: field70,
        };

        // Build MX pacs.008 XML
        const mxXml = buildMxPacs008(pacs008Data, senderBic, receiverBic, debtor, creditor, dbtrAgt, cdtrAgt);

        // Set unique identifier
        finalUniqueIdentifier = debtor.account || field20 || 'UNKNOWN_ID';

        // Save to database asynchronously
        saveMt103ToDb(pacs008Data, mxXml).catch(err => {
            console.error("Background DB save for MT103 conversion failed:", err);
        });

        return {
            message: mxXml,
            uniqueIdentifier: finalUniqueIdentifier,
            convertedFrom: 'MT103',
            convertedTo: 'MX pacs.008',
            status: 'success',
            error: null,
            parsedData: pacs008Data
        };

    } catch (error) {
        console.error(`Failed to convert MT103 to MX pacs.008: ${error.message}`, error.stack);
        return {
            message: null,
            uniqueIdentifier: finalUniqueIdentifier,
            convertedFrom: 'MT103',
            convertedTo: 'MX pacs.008',
            status: 'failed',
            error: `MT103 to MX (pacs.008) Conversion Error: ${error.message}`
        };
    }
};

// Build full MX pacs.008 XML structure
function buildMxPacs008(pacs008Data, senderBic, receiverBic, debtor, creditor, dbtrAgt, cdtrAgt) {
    const now = new Date().toISOString();
    const msgId = pacs008Data.grp_hdr_msg_id;
    const creDate = pacs008Data.grp_hdr_cre_dt_tm;

    // Build XML string
    let xml = `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pacs.008.003.02">
  <FIToFICstmrCdtTrf>
    <GrpHdr>
      <MsgId>${msgId}</MsgId>
      <CreDtTm>${creDate}</CreDtTm>
      <NbOfTxs>1</NbOfTxs>
      <SttlmInf>
        <SttlmMtd>CLRG</SttlmMtd>
      </SttlmInf>
    </GrpHdr>
    <CdtTrfTxInf>
      <PmtId>
        <InstrId>${pacs008Data.instr_id}</InstrId>
        <EndToEndId>${pacs008Data.end_to_end_id}</EndToEndId>
        <TxId>${pacs008Data.tx_id}</TxId>
      </PmtId>
      <PmtTpInf>
        <InstrPrty>NORM</InstrPrty>
        <SvcLvl>
          <Cd>SEPA</Cd>
        </SvcLvl>
      </PmtTpInf>
      <IntrBkSttlmAmt Ccy="${pacs008Data.intr_bk_sttlm_ccy}">${pacs008Data.intr_bk_sttlm_amt}</IntrBkSttlmAmt>
      <IntrBkSttlmDt>${pacs008Data.intr_bk_sttlm_dt}</IntrBkSttlmDt>
      <InstdAmt Ccy="${pacs008Data.instd_ccy}">${pacs008Data.instd_amt}</InstdAmt>
      <ChrgBr>${pacs008Data.chrg_br}</ChrgBr>
      <Dbtr>
        <Nm>${pacs008Data.dbtr_nm}</Nm>
      </Dbtr>
      <DbtrAcct>
        <Id>
          <IBAN>${pacs008Data.dbtr_acct_id_iban}</IBAN>
        </Id>
      </DbtrAcct>
      <DbtrAgt>
        <FinInstnId>
          <BICFI>${pacs008Data.dbtr_agt_bic}</BICFI>
        </FinInstnId>
      </DbtrAgt>
      <CdtrAgt>
        <FinInstnId>
          <BICFI>${pacs008Data.cdtr_agt_bic}</BICFI>
        </FinInstnId>
      </CdtrAgt>
      <Cdtr>
        <Nm>${pacs008Data.cdtr_nm}</Nm>
      </Cdtr>
      <CdtrAcct>
        <Id>
          <IBAN>${pacs008Data.cdtr_acct_id_iban}</IBAN>
        </Id>
      </CdtrAcct>
      <RmtInf>
        <Ustrd>${pacs008Data.rmt_inf_ustrd || 'N/A'}</Ustrd>
      </RmtInf>
    </CdtTrfTxInf>
  </FIToFICstmrCdtTrf>
</Document>`;

    return xml;
}

// export { mt103ToMxConverter };
// export default mt103ToMxConverter;
// Export mx103ToMtConverter (MX to MT converter) - placeholder for now
// Users can implement this by converting MX files to MT format
export const mx103ToMtConverter = async (mx103Message) => {
    // This would be the reverse conversion (MX pacs.008 to MT103)
    // For now, returning a placeholder response
    console.warn('mx103ToMtConverter: MX to MT conversion not yet implemented');
    return {
        message: null,
        convertedFrom: 'MX103',
        convertedTo: 'MT103',
        status: 'failed',
        error: 'MX to MT conversion not yet implemented. Use mt103ToMxConverter for MT to MX.'
    };
};
