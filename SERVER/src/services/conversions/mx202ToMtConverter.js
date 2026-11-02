import xml2js from 'xml2js';
import { pgConnectionConfig } from '../../utilities/pgConnectionConfig.js';

// Helper function to format date YYMMDD (from mx103ToMtConverter)
const formatDateYYMMDD = (isoDateString) => {
    if (!isoDateString || typeof isoDateString !== 'string') return null;
    try {
        const date = new Date(isoDateString.endsWith('Z') ? isoDateString : isoDateString + 'Z');
        if (isNaN(date.getTime())) {
            console.warn("Could not parse date:", isoDateString);
            return null;
        }
        const year = date.getUTCFullYear().toString().slice(-2);
        const month = (date.getUTCMonth() + 1).toString().padStart(2, '0');
        const day = date.getUTCDate().toString().padStart(2, '0');
        return `${year}${month}${day}`;
    } catch (e) {
        console.warn("Could not format date:", isoDateString, e);
        return null;
    }
};

// Helper function to format amount with comma decimal separator (from mx103ToMtConverter)
const formatAmount = (amountString) => {
    if (amountString === null || amountString === undefined || amountString === '') return '0,00';
    const numStr = String(amountString);
    const cleanedStr = numStr.replace(/,/g, '');
    const num = parseFloat(cleanedStr);
    if (isNaN(num)) return '0,00';
    return num.toFixed(2).replace('.', ',');
};

// Helper function to safely get nested properties (from mx103ToMtConverter)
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

// Helper function to get attribute value (from mx103ToMtConverter)
const getAttribute = (obj, path, attrName, defaultValue = null) => {
    const element = getNestedValue(obj, path, null);
    if (typeof element === 'object' && element !== null && element.$ && element.$[attrName] !== undefined) {
        return element.$[attrName];
    }
    return defaultValue;
};

// Helper function to get text content ('_') from an element node (from mx103ToMtConverter)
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

// Helper to extract specific item value from SplmtryData (from mx103ToMtConverter)
const getSupplementaryItemValue = (node, targetItemTp, expectedPlcAndNm = 'MT_HEADER_METADATA') => {
    if (!node || !node.SplmtryData) return null;
    const splmtryDataNode = Array.isArray(node.SplmtryData) ? node.SplmtryData[0] : node.SplmtryData;

    const plcAndNm = getTextContent(splmtryDataNode, 'PlcAndNm');
    if (plcAndNm && plcAndNm.trim() === expectedPlcAndNm) {
        const cntsNode = getNestedValue(splmtryDataNode, 'Envlp.Cnts');
        if (cntsNode && cntsNode.Item) {
            const items = Array.isArray(cntsNode.Item) ? cntsNode.Item : [cntsNode.Item];
            for (const item of items) {
                const itemTp = getTextContent(item, 'Tp');
                if (itemTp && itemTp.trim() === targetItemTp) {
                    const itemVal = getNestedValue(item, 'Val');
                    const value = typeof itemVal === 'object' && itemVal !== null && itemVal._ !== undefined ? itemVal._ : itemVal;
                    if (value !== null && String(value).trim() !== '') return String(value).trim();
                }
            }
        }
    }
    return null;
};

// Helper function to build Agent Field (5XA options) (from mx103ToMtConverter, slightly adapted for MT202 if needed)
const buildAgentField = (tag, option, bic, account, nameAddressLines = []) => {
    if (!bic && !account && (!nameAddressLines || nameAddressLines.length === 0)) return '';
    let fieldContent = '';
    let finalOption = option; // Default option

    if (bic) {
        finalOption = 'A'; // Option A if BIC is present
        fieldContent += `${bic}\n`;
        if (account) fieldContent += `/${account}\n`; // Account is rare with option A in MT202 agent fields but possible
    } else if (account) { // Option D is more common if account is present without BIC
        fieldContent += `/${account}\n`;
        if (nameAddressLines && nameAddressLines.length > 0) {
            finalOption = 'D';
            nameAddressLines.forEach(line => fieldContent += `${line.trim()}\n`);
        } else {
             // For MT202, if only account, it might be option D with no name/address, or it might be invalid.
             // Let's assume it's option D if account is present.
            finalOption = 'D';
        }
    } else if (nameAddressLines && nameAddressLines.length > 0) {
        finalOption = 'D';
        nameAddressLines.forEach(line => fieldContent += `${line.trim()}\n`);
    } else {
        return ''; // Not enough info
    }

    const trimmedContent = fieldContent.trim();
    return trimmedContent ? `:${tag}${finalOption}:${trimmedContent}\n` : '';
};

async function savePacs009ToDb(pacs009Data, rawXml) {
    const dbClient = pgConnectionConfig;
    if (!dbClient) {
        console.warn('Database client not available. Skipping database save for pacs.009.');
        return;
    }

    const query = `
        INSERT INTO pacs009_messages (
            ah_biz_msg_idr, ah_msg_def_idr, ah_biz_svc, ah_cre_dt,
            saa_sndr_ref, saa_msg_idr, saa_sndr_bic, saa_rcvr_bic,
            grp_hdr_msg_id, grp_hdr_cre_dt_tm, grp_hdr_nb_of_txs, grp_hdr_sttlm_mtd,
            instr_id, end_to_end_id, tx_id, uetr,
            pmt_tp_inf_instr_prty, pmt_tp_inf_svc_lvl_cd, pmt_tp_inf_svc_lvl_prtry,
            pmt_tp_inf_lcl_instrm_cd, pmt_tp_inf_lcl_instrm_prtry,
            pmt_tp_inf_ctgy_purp_cd, pmt_tp_inf_ctgy_purp_prtry,
            intr_bk_sttlm_amt, intr_bk_sttlm_ccy, intr_bk_sttlm_dt,
            instg_agt_bic, instg_agt_nm_adr, instg_agt_acct_id_othr, instg_agt_acct_id_iban,
            instd_agt_bic, instd_agt_nm_adr, instd_agt_acct_id_othr, instd_agt_acct_id_iban,
            intrmy_agt1_bic, intrmy_agt1_nm_adr, intrmy_agt1_acct_id_othr, intrmy_agt1_acct_id_iban,
            cdtr_agt_bic, cdtr_agt_nm_adr, cdtr_agt_acct_id_othr, cdtr_agt_acct_id_iban,
            prvs_instg_agts,
            instr_for_nxt_agt,
            undrlyg_cstmr_cdt_trf,
            raw_xml, created_at
        ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
            $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
            $31, $32, $33, $34, $35, $36, $37, $38, $39, $40, $41, $42, $43, $44,
            $45, $46, NOW()
        )
        ON CONFLICT (grp_hdr_msg_id) DO NOTHING; 
    `;

    try {
        await dbClient.query(query, [
            pacs009Data.ah_biz_msg_idr, pacs009Data.ah_msg_def_idr, pacs009Data.ah_biz_svc, pacs009Data.ah_cre_dt,
            pacs009Data.saa_sndr_ref, pacs009Data.saa_msg_idr, pacs009Data.saa_sndr_bic, pacs009Data.saa_rcvr_bic,
            pacs009Data.grp_hdr_msg_id, pacs009Data.grp_hdr_cre_dt_tm, pacs009Data.grp_hdr_nb_of_txs, pacs009Data.grp_hdr_sttlm_mtd,
            pacs009Data.instr_id, pacs009Data.end_to_end_id, pacs009Data.tx_id, pacs009Data.uetr,
            pacs009Data.pmt_tp_inf_instr_prty, pacs009Data.pmt_tp_inf_svc_lvl_cd, pacs009Data.pmt_tp_inf_svc_lvl_prtry,
            pacs009Data.pmt_tp_inf_lcl_instrm_cd, pacs009Data.pmt_tp_inf_lcl_instrm_prtry,
            pacs009Data.pmt_tp_inf_ctgy_purp_cd, pacs009Data.pmt_tp_inf_ctgy_purp_prtry,
            pacs009Data.intr_bk_sttlm_amt, pacs009Data.intr_bk_sttlm_ccy, pacs009Data.intr_bk_sttlm_dt,
            pacs009Data.instg_agt_bic, JSON.stringify(pacs009Data.instg_agt_nm_adr || null), pacs009Data.instg_agt_acct_id_othr, pacs009Data.instg_agt_acct_id_iban,
            pacs009Data.instd_agt_bic, JSON.stringify(pacs009Data.instd_agt_nm_adr || null), pacs009Data.instd_agt_acct_id_othr, pacs009Data.instd_agt_acct_id_iban,
            pacs009Data.intrmy_agt1_bic, JSON.stringify(pacs009Data.intrmy_agt1_nm_adr || null), pacs009Data.intrmy_agt1_acct_id_othr, pacs009Data.intrmy_agt1_acct_id_iban,
            pacs009Data.cdtr_agt_bic, JSON.stringify(pacs009Data.cdtr_agt_nm_adr || null), pacs009Data.cdtr_agt_acct_id_othr, pacs009Data.cdtr_agt_acct_id_iban,
            JSON.stringify(pacs009Data.prvs_instg_agts || null),
            pacs009Data.instr_for_nxt_agt,
            JSON.stringify(pacs009Data.undrlyg_cstmr_cdt_trf || null),
            rawXml
        ]);
        console.log('pacs.009 message saved to database with GrpHdr.MsgId:', pacs009Data.grp_hdr_msg_id);
    } catch (dbError) {
        console.error('Error saving pacs.009 message to database:', dbError.stack);
    }
}

export const mx202ToMtConverter = async (mx202Message) => {
    try {
        const parser = new xml2js.Parser({
            explicitArray: false,
            tagNameProcessors: [xml2js.processors.stripPrefix],
            attrNameProcessors: [xml2js.processors.stripPrefix],
        });
        const result = await parser.parseStringPromise(mx202Message);

        const dataPDU = result.DataPDU;
        if (!dataPDU) throw new Error('Invalid MX message: Missing Saa:DataPDU root element');

        const saaHeaderNode = dataPDU.Header;
        const bodyNode = dataPDU.Body;
        if (!saaHeaderNode || !bodyNode) throw new Error('Invalid MX message: Missing Saa:Header or Saa:Body');

        const appHdr = bodyNode.AppHdr;
        const pacsDoc = bodyNode.Document;
        if (!appHdr) throw new Error('Invalid MX message: Missing AppHdr');
        if (!pacsDoc || !pacsDoc.FIToFICdtTrf) throw new Error('Invalid MX message: Missing Document or FIToFICdtTrf (pacs.009)');

        const fiCreditTransfer = pacsDoc.FIToFICdtTrf;
        const paymentInfo = fiCreditTransfer.CdtTrfTxInf;
        if (!paymentInfo) throw new Error('Invalid MX message: Missing CdtTrfTxInf');

        // --- Prepare data for database insertion ---
        const pacs009DataForDb = {
            ah_biz_msg_idr: getTextContent(appHdr, 'BizMsgIdr'),
            ah_msg_def_idr: getTextContent(appHdr, 'MsgDefIdr'),
            ah_biz_svc: getTextContent(appHdr, 'BizSvc'),
            ah_cre_dt: getTextContent(appHdr, 'CreDt') ? new Date(getTextContent(appHdr, 'CreDt')) : null,
            saa_sndr_ref: getTextContent(saaHeaderNode, 'Message.SenderReference'),
            saa_msg_idr: getTextContent(saaHeaderNode, 'Message.MessageIdentifier'),
            saa_sndr_bic: getNestedValue(saaHeaderNode, 'Message.Sender.FullName.X1'),
            saa_rcvr_bic: getNestedValue(saaHeaderNode, 'Message.Receiver.FullName.X1'),
            grp_hdr_msg_id: getTextContent(fiCreditTransfer, 'GrpHdr.MsgId'),
            grp_hdr_cre_dt_tm: getTextContent(fiCreditTransfer, 'GrpHdr.CreDtTm') ? new Date(getTextContent(fiCreditTransfer, 'GrpHdr.CreDtTm')) : null,
            grp_hdr_nb_of_txs: parseInt(getTextContent(fiCreditTransfer, 'GrpHdr.NbOfTxs'), 10) || null,
            grp_hdr_sttlm_mtd: getTextContent(fiCreditTransfer, 'GrpHdr.SttlmInf.SttlmMtd'),
            instr_id: getTextContent(paymentInfo, 'PmtId.InstrId'),
            end_to_end_id: getTextContent(paymentInfo, 'PmtId.EndToEndId'),
            tx_id: getTextContent(paymentInfo, 'PmtId.TxId'),
            uetr: getTextContent(paymentInfo, 'PmtId.UETR') || getTextContent(fiCreditTransfer, 'GrpHdr.PmtId.UETR'), // UETR can be in GrpHdr for pacs.009
            pmt_tp_inf_instr_prty: getTextContent(paymentInfo, 'PmtTpInf.InstrPrty.Cd'),
            pmt_tp_inf_svc_lvl_cd: getTextContent(paymentInfo, 'PmtTpInf.SvcLvl.Cd'),
            pmt_tp_inf_svc_lvl_prtry: getTextContent(paymentInfo, 'PmtTpInf.SvcLvl.Prtry'),
            pmt_tp_inf_lcl_instrm_cd: getTextContent(paymentInfo, 'PmtTpInf.LclInstrm.Cd'),
            pmt_tp_inf_lcl_instrm_prtry: getTextContent(paymentInfo, 'PmtTpInf.LclInstrm.Prtry'),
            pmt_tp_inf_ctgy_purp_cd: getTextContent(paymentInfo, 'PmtTpInf.CtgyPurp.Cd'),
            pmt_tp_inf_ctgy_purp_prtry: getTextContent(paymentInfo, 'PmtTpInf.CtgyPurp.Prtry'),
            intr_bk_sttlm_amt: parseFloat(getTextContent(paymentInfo, 'IntrBkSttlmAmt')) || null,
            intr_bk_sttlm_ccy: getAttribute(paymentInfo, 'IntrBkSttlmAmt', 'Ccy'),
            intr_bk_sttlm_dt: getTextContent(paymentInfo, 'IntrBkSttlmDt'),
            instg_agt_bic: getTextContent(paymentInfo, 'InstgAgt.FinInstnId.BICFI'),
            instg_agt_nm_adr: getNestedValue(paymentInfo, 'InstgAgt.FinInstnId.NmAndAdr'),
            instg_agt_acct_id_othr: getTextContent(paymentInfo, 'InstgAgtAcct.Id.Othr.Id'),
            instg_agt_acct_id_iban: getTextContent(paymentInfo, 'InstgAgtAcct.Id.IBAN'),
            instd_agt_bic: getTextContent(paymentInfo, 'InstdAgt.FinInstnId.BICFI'),
            instd_agt_nm_adr: getNestedValue(paymentInfo, 'InstdAgt.FinInstnId.NmAndAdr'),
            instd_agt_acct_id_othr: getTextContent(paymentInfo, 'InstdAgtAcct.Id.Othr.Id'),
            instd_agt_acct_id_iban: getTextContent(paymentInfo, 'InstdAgtAcct.Id.IBAN'),
            intrmy_agt1_bic: getTextContent(paymentInfo, 'IntrmyAgt1.FinInstnId.BICFI'),
            intrmy_agt1_nm_adr: getNestedValue(paymentInfo, 'IntrmyAgt1.FinInstnId.NmAndAdr'),
            intrmy_agt1_acct_id_othr: getTextContent(paymentInfo, 'IntrmyAgt1Acct.Id.Othr.Id'),
            intrmy_agt1_acct_id_iban: getTextContent(paymentInfo, 'IntrmyAgt1Acct.Id.IBAN'),
            cdtr_agt_bic: getTextContent(paymentInfo, 'CdtrAgt.FinInstnId.BICFI'), // Beneficiary FI in pacs.009 context
            cdtr_agt_nm_adr: getNestedValue(paymentInfo, 'CdtrAgt.FinInstnId.NmAndAdr'),
            cdtr_agt_acct_id_othr: getTextContent(paymentInfo, 'CdtrAgtAcct.Id.Othr.Id'),
            cdtr_agt_acct_id_iban: getTextContent(paymentInfo, 'CdtrAgtAcct.Id.IBAN'),
            prvs_instg_agts: getNestedValue(paymentInfo, 'PrvsInstgAgt'),
            instr_for_nxt_agt: getTextContent(paymentInfo, 'InstrForNxtAgt.InstrInf'),
            undrlyg_cstmr_cdt_trf: getNestedValue(paymentInfo, 'UndrlygCstmrCdtTrf'), // For pacs.009COV
        };

        savePacs009ToDb(pacs009DataForDb, mx202Message).catch(err => {
            console.error("Background DB save for pacs.009 failed:", err);
        });

        // --- MT Block 1 & 2 ---
        // Try to get original blocks from supplementary data first
        let block1 = getSupplementaryItemValue(appHdr, 'OriginalBlock1') ||
                     `F01${getNestedValue(saaHeaderNode, 'Message.Sender.FullName.X1', 'SENDERBICXXXX').padEnd(12, 'X')}0000000000`;
        let block2 = getSupplementaryItemValue(appHdr, 'OriginalBlock2') ||
                     `I202${getNestedValue(saaHeaderNode, 'Message.Receiver.FullName.X1', 'RECEIVERBICXX').padEnd(12, 'X')}N`;

        // --- MT Block 4 ---
        let block4 = '\n';

        // :20: Transaction Reference Number
        block4 += `:20:${getTextContent(paymentInfo, 'PmtId.InstrId', 'UNKNOWNREF')}\n`;

        // :21: Related Reference
        const relatedRef = getTextContent(paymentInfo, 'PmtId.TxId');
        if (relatedRef) block4 += `:21:${relatedRef}\n`;

        // :32A: Value Date, Currency, Amount
        const valDate = formatDateYYMMDD(getTextContent(paymentInfo, 'IntrBkSttlmDt'));
        const sttlmCcy = getAttribute(paymentInfo, 'IntrBkSttlmAmt', 'Ccy');
        const sttlmAmt = formatAmount(getTextContent(paymentInfo, 'IntrBkSttlmAmt'));
        if (valDate && sttlmCcy && sttlmAmt) {
            block4 += `:32A:${valDate}${sttlmCcy}${sttlmAmt}\n`;
        }

        // :52A/D: Ordering Institution (Instructing Agent in pacs.009)
        const instgAgtBIC = getTextContent(paymentInfo, 'InstgAgt.FinInstnId.BICFI');
        const instgAgtAcct = getTextContent(paymentInfo, 'InstgAgt.InstgAgtAcct.Id.Othr.Id'); // Account for InstgAgt
        // For MT202, :52A/D usually doesn't have extensive name/address, primarily BIC.
        block4 += buildAgentField('52', 'A', instgAgtBIC, instgAgtAcct);

        // :53A/B/D: Sender's Correspondent (Instructed Agent in pacs.009)
        const instdAgtBIC = getTextContent(paymentInfo, 'InstdAgt.FinInstnId.BICFI');
        const instdAgtAcct = getTextContent(paymentInfo, 'InstdAgt.InstdAgtAcct.Id.Othr.Id');
        block4 += buildAgentField('53', 'A', instdAgtBIC, instdAgtAcct);

        // :56A/C/D: Intermediary (IntermediaryAgent1 in pacs.009)
        const intrmyAgt1BIC = getTextContent(paymentInfo, 'IntrmyAgt1.FinInstnId.BICFI');
        const intrmyAgt1Acct = getTextContent(paymentInfo, 'IntrmyAgt1.IntrmyAgt1Acct.Id.Othr.Id');
        block4 += buildAgentField('56', 'A', intrmyAgt1BIC, intrmyAgt1Acct);

        // :57A/B/D: Account With Institution (CreditorAgent in pacs.009 for bank-to-bank)
        const cdtrAgtBIC = getTextContent(paymentInfo, 'CdtrAgt.FinInstnId.BICFI');
        const cdtrAgtAcct = getTextContent(paymentInfo, 'CdtrAgt.CdtrAgtAcct.Id.Othr.Id');
        block4 += buildAgentField('57', 'A', cdtrAgtBIC, cdtrAgtAcct);

        // :58A/D: Beneficiary Institution (Creditor in pacs.009)
        const cdtrBIC = getTextContent(paymentInfo, 'Cdtr.FinInstnId.BICFI');
        const cdtrAcct = getTextContent(paymentInfo, 'Cdtr.Acct.Id.Othr.Id');
        const cdtrNameFromMx = getTextContent(paymentInfo, 'Cdtr.FinInstnId.NmAndAdr.Nm');
        let cdtrAdrLinesFromMx = getNestedValue(paymentInfo, 'Cdtr.FinInstnId.NmAndAdr.AdrLine', []);
        cdtrAdrLinesFromMx = Array.isArray(cdtrAdrLinesFromMx) ? cdtrAdrLinesFromMx : (cdtrAdrLinesFromMx ? [cdtrAdrLinesFromMx] : []);

        let finalNameAndAdrLinesForMt = [];
        if (cdtrNameFromMx) {
            // If AdrLine elements are missing from MX (meaning mt202ToMxConverter concatenated into Nm)
            // and Nm has content, split Nm by space to reconstruct lines.
            if (cdtrAdrLinesFromMx.length === 0 && cdtrNameFromMx.includes(' ')) {
                finalNameAndAdrLinesForMt = cdtrNameFromMx.split(' ');
            } else {
                // If AdrLine has content, or Nm is a single segment, use them as is.
                finalNameAndAdrLinesForMt = [cdtrNameFromMx, ...cdtrAdrLinesFromMx];
            }
        } else {
            finalNameAndAdrLinesForMt = cdtrAdrLinesFromMx;
        }

        block4 += buildAgentField('58', 'A', cdtrBIC, cdtrAcct, finalNameAndAdrLinesForMt);

        // :72: Sender to Receiver Information (Instruction For Next Agent in pacs.009)
        const instrForNxtAgt = getTextContent(paymentInfo, 'InstrForNxtAgt.InstrInf');
        if (instrForNxtAgt) {
            // MT72 lines should start with / if not the first line, or be structured with codes.
            // Basic mapping: replace newlines with MT72 continuation.
            // A more robust solution would parse codes like /CODE/ from instrForNxtAgt.
            const lines = instrForNxtAgt.split('\n').map(l => l.trimEnd());
            let field72Content = lines[0] || '';
            for (let i = 1; i < lines.length; i++) {
                field72Content += `\n${lines[i]}`; // Simple newline, MT spec for :72: is more complex
            }
            if (field72Content.trim()) {
                 block4 += `:72:${field72Content.trim()}\n`;
            }
        }

        const mt202 = `{1:${block1}}{2:${block2}}{4:${block4.trimEnd()}\n-}`;

        // Determine the uniqueIdentifier for the return object
        // Prioritize Ordering Institution's account, then Sender's Correspondent's account, then Instruction ID
        let finalUniqueIdentifier;
        const orderingInstAccount = getTextContent(paymentInfo, 'InstgAgt.InstgAgtAcct.Id.Othr.Id');
        const sendersCorrAccount = getTextContent(paymentInfo, 'InstdAgt.InstdAgtAcct.Id.Othr.Id');

        if (orderingInstAccount) {
            finalUniqueIdentifier = orderingInstAccount;
        } else if (sendersCorrAccount) {
            finalUniqueIdentifier = sendersCorrAccount;
        } else {
            finalUniqueIdentifier = getTextContent(paymentInfo, 'PmtId.InstrId', 'UNKNOWN_ID');
        }

        return {
            message: mt202,
            uniqueIdentifier: finalUniqueIdentifier,
            convertedFrom: 'MX202', // or MX (pacs.009)
            convertedTo: 'MT202',
            status: 'success',
            error: null
        };

    } catch (error) {
        console.error(`Failed to convert MX pacs.009 (SAA) to MT202: ${error.message}`, error.stack);
        return {
            message: null,
            convertedFrom: 'MX202', // or MX (pacs.009)
            uniqueIdentifier: null,
            convertedTo: 'MT202',
            status: 'failed',
            error: `MX (SAA) pacs.009 to MT202 Conversion Error: ${error.message}`
        };
    }
}
