import xml2js from 'xml2js';
import { pgConnectionConfig } from '../../utilities/pgConnectionConfig.js';

// Helper function to format date YYMMDD (from other converters)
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

// Helper function to format amount with comma decimal separator (from other converters)
const formatAmount = (amountString) => {
    if (amountString === null || amountString === undefined || amountString === '') return '0,00';
    const numStr = String(amountString);
    const cleanedStr = numStr.replace(/,/g, '');
    const num = parseFloat(cleanedStr);
    if (isNaN(num)) return '0,00';
    return num.toFixed(2).replace('.', ',');
};

// Helper function to safely get nested properties (from other converters)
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

// Helper function to get attribute value (from other converters)
const getAttribute = (obj, path, attrName, defaultValue = null) => {
    const element = getNestedValue(obj, path, null);
    if (typeof element === 'object' && element !== null && element.$ && element.$[attrName] !== undefined) {
        return element.$[attrName];
    }
    return defaultValue;
};

// Helper function to get text content ('_') from an element node (from other converters)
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

// Helper to extract specific item value from SplmtryData (from other converters)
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

// Helper to build MT940 balance field (:60F:, :62F:, :64:)
const buildMt940BalanceField = (tag, balanceNode) => {
    if (!balanceNode) return '';
    const cdInd = getTextContent(balanceNode, 'CdtDbtInd') === 'CRDT' ? 'C' : 'D';
    const date = formatDateYYMMDD(getTextContent(balanceNode, 'Dt.Dt'));
    const ccy = getAttribute(balanceNode, 'Amt', 'Ccy');
    const amt = formatAmount(getTextContent(balanceNode, 'Amt'));
    if (date && ccy && amt) {
        return `:${tag}:${cdInd}${date}${ccy}${amt}\n`;
    }
    return '';
};

// Helper to build the value part of an MT940 statement line field (:61:)
const buildMt940StatementLineValue  = (entryNode) => {
    if (!entryNode) return '';
    const valDate = formatDateYYMMDD(getTextContent(entryNode, 'ValDt.Dt'));
    const entryDateMMDD = formatDateYYMMDD(getTextContent(entryNode, 'BookgDt.Dt'))?.substring(2, 6) || valDate?.substring(2, 6); // MM DD from booking date or value date
    let cdInd = getTextContent(entryNode, 'CdtDbtInd') === 'CRDT' ? 'C' : 'D';
    if (getTextContent(entryNode, 'RvslInd') === 'true') {
        cdInd = 'R' + cdInd;
    }
    const amt = formatAmount(getTextContent(entryNode, 'Amt'));
    const txCode = getTextContent(entryNode, 'NtryDtls.TxDtls.BkTxCd.Prtry.Cd', 'NMSC'); // Default to NMSC if not found
    const custRef = getTextContent(entryNode, 'NtryDtls.TxDtls.Refs.EndToEndId', 'NONREF');
    const bankRef = getTextContent(entryNode, 'NtryDtls.TxDtls.Refs.AcctSvcrRef');

    if (valDate && amt) {
        let lineValue = `${valDate}${entryDateMMDD || ''}${cdInd}${amt}${txCode}${custRef}`;
        if (bankRef) {
            lineValue += `//${bankRef}`;
        }
        return lineValue;
    }
    return '';
};

async function saveCamt053ToDb(camt053Data, rawXml) {
    const dbClient = pgConnectionConfig;
    if (!dbClient) {
        console.warn('Database client not available. Skipping database save for camt.053.');
        return;
    }

    const query = `
        INSERT INTO camt053_messages (
            ah_biz_msg_idr, ah_msg_def_idr, ah_biz_svc, ah_cre_dt,
            saa_sndr_ref, saa_msg_idr, saa_sndr_bic, saa_rcvr_bic,
            grp_hdr_msg_id, grp_hdr_cre_dt_tm,
            stmt_id, stmt_elctrnc_seq_nb, stmt_lgl_seq_nb, stmt_cre_dt_tm,
            stmt_fr_to_dt_fr_dt_tm, stmt_fr_to_dt_to_dt_tm,
            acct_id_iban, acct_id_othr, acct_ccy, acct_nm,
            acct_ownr_nm, acct_ownr_id,
            acct_svcr_bic, acct_svcr_nm_adr,
            stmt_balances,
            txs_summry_ttl_ntries_nb, txs_summry_ttl_ntries_sum,
            txs_summry_ttl_cdt_ntries_nb, txs_summry_ttl_cdt_ntries_sum,
            txs_summry_ttl_dbt_ntries_nb, txs_summry_ttl_dbt_ntries_sum,
            stmt_entries, stmt_addtl_info,
            raw_xml, created_at
        ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
            $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
            $31, $32, $33, $34, NOW()
        )
        ON CONFLICT (grp_hdr_msg_id, stmt_id) DO NOTHING; 
    `;

    try {
        await dbClient.query(query, [
            camt053Data.ah_biz_msg_idr, camt053Data.ah_msg_def_idr, camt053Data.ah_biz_svc, camt053Data.ah_cre_dt,
            camt053Data.saa_sndr_ref, camt053Data.saa_msg_idr, camt053Data.saa_sndr_bic, camt053Data.saa_rcvr_bic,
            camt053Data.grp_hdr_msg_id, camt053Data.grp_hdr_cre_dt_tm,
            camt053Data.stmt_id, camt053Data.stmt_elctrnc_seq_nb, camt053Data.stmt_lgl_seq_nb, camt053Data.stmt_cre_dt_tm,
            camt053Data.stmt_fr_to_dt_fr_dt_tm, camt053Data.stmt_fr_to_dt_to_dt_tm,
            camt053Data.acct_id_iban, camt053Data.acct_id_othr, camt053Data.acct_ccy, camt053Data.acct_nm,
            camt053Data.acct_ownr_nm, JSON.stringify(camt053Data.acct_ownr_id || null),
            camt053Data.acct_svcr_bic, JSON.stringify(camt053Data.acct_svcr_nm_adr || null),
            JSON.stringify(camt053Data.stmt_balances || null),
            camt053Data.txs_summry_ttl_ntries_nb, camt053Data.txs_summry_ttl_ntries_sum,
            camt053Data.txs_summry_ttl_cdt_ntries_nb, camt053Data.txs_summry_ttl_cdt_ntries_sum,
            camt053Data.txs_summry_ttl_dbt_ntries_nb, camt053Data.txs_summry_ttl_dbt_ntries_sum,
            JSON.stringify(camt053Data.stmt_entries || null), camt053Data.stmt_addtl_info,
            rawXml
        ]);
        console.log('camt.053 message saved to database with GrpHdr.MsgId:', camt053Data.grp_hdr_msg_id, 'Stmt.Id:', camt053Data.stmt_id);
    } catch (dbError) {
        console.error('Error saving camt.053 message to database:', dbError.stack);
    }
}

export const mx940ToMtConverter = async (mx940Message) => {
    try {
        const parser = new xml2js.Parser({
            explicitArray: false,
            tagNameProcessors: [xml2js.processors.stripPrefix],
            attrNameProcessors: [xml2js.processors.stripPrefix],
        });
        const result = await parser.parseStringPromise(mx940Message);

        const dataPDU = result.DataPDU;
        if (!dataPDU) throw new Error('Invalid MX message: Missing Saa:DataPDU root element');

        const saaHeaderNode = dataPDU.Header;
        const bodyNode = dataPDU.Body;
        if (!saaHeaderNode || !bodyNode) throw new Error('Invalid MX message: Missing Saa:Header or Saa:Body');

        const appHdr = bodyNode.AppHdr;
        const camtDoc = bodyNode.Document;
        if (!appHdr) throw new Error('Invalid MX message: Missing AppHdr');
        if (!camtDoc || !camtDoc.BkToCstmrStmt || !camtDoc.BkToCstmrStmt.Stmt) {
            throw new Error('Invalid MX message: Missing Document, BkToCstmrStmt, or Stmt');
        }

        const bkToCstmrStmtNode = camtDoc.BkToCstmrStmt;
        const stmt = bkToCstmrStmtNode.Stmt;

        // --- Prepare data for database insertion ---
        const camt053DataForDb = {
            ah_biz_msg_idr: getTextContent(appHdr, 'BizMsgIdr'),
            ah_msg_def_idr: getTextContent(appHdr, 'MsgDefIdr'),
            ah_biz_svc: getTextContent(appHdr, 'BizSvc'),
            ah_cre_dt: getTextContent(appHdr, 'CreDt') ? new Date(getTextContent(appHdr, 'CreDt')) : null,
            saa_sndr_ref: getTextContent(saaHeaderNode, 'Message.SenderReference'),
            saa_msg_idr: getTextContent(saaHeaderNode, 'Message.MessageIdentifier'),
            saa_sndr_bic: getNestedValue(saaHeaderNode, 'Message.Sender.FullName.X1'),
            saa_rcvr_bic: getNestedValue(saaHeaderNode, 'Message.Receiver.FullName.X1'),
            grp_hdr_msg_id: getTextContent(bkToCstmrStmtNode, 'GrpHdr.MsgId'),
            grp_hdr_cre_dt_tm: getTextContent(bkToCstmrStmtNode, 'GrpHdr.CreDtTm') ? new Date(getTextContent(bkToCstmrStmtNode, 'GrpHdr.CreDtTm')) : null,
            stmt_id: getTextContent(stmt, 'Id'),
            stmt_elctrnc_seq_nb: getTextContent(stmt, 'ElctrncSeqNb'),
            stmt_lgl_seq_nb: getTextContent(stmt, 'LglSeqNb'),
            stmt_cre_dt_tm: getTextContent(stmt, 'CreDtTm') ? new Date(getTextContent(stmt, 'CreDtTm')) : null,
            stmt_fr_to_dt_fr_dt_tm: getTextContent(stmt, 'FrToDt.FrDtTm') ? new Date(getTextContent(stmt, 'FrToDt.FrDtTm')) : null,
            stmt_fr_to_dt_to_dt_tm: getTextContent(stmt, 'FrToDt.ToDtTm') ? new Date(getTextContent(stmt, 'FrToDt.ToDtTm')) : null,
            acct_id_iban: getTextContent(stmt, 'Acct.Id.IBAN'),
            acct_id_othr: getTextContent(stmt, 'Acct.Id.Othr.Id'),
            acct_ccy: getTextContent(stmt, 'Acct.Ccy'),
            acct_nm: getTextContent(stmt, 'Acct.Nm'),
            acct_ownr_nm: getTextContent(stmt, 'Acct.Ownr.Nm'),
            acct_ownr_id: getNestedValue(stmt, 'Acct.Ownr.Id'),
            acct_svcr_bic: getTextContent(stmt, 'Acct.Svcr.FinInstnId.BICFI'),
            acct_svcr_nm_adr: getNestedValue(stmt, 'Acct.Svcr.FinInstnId.NmAndAdr'),
            stmt_balances: getNestedValue(stmt, 'Bal'), // Array of Balances
            txs_summry_ttl_ntries_nb: getTextContent(stmt, 'TxsSummry.TtlNtries.NbOfNtries'),
            txs_summry_ttl_ntries_sum: parseFloat(getTextContent(stmt, 'TxsSummry.TtlNtries.Sum')) || null,
            txs_summry_ttl_cdt_ntries_nb: getTextContent(stmt, 'TxsSummry.TtlCdtNtries.NbOfNtries'),
            txs_summry_ttl_cdt_ntries_sum: parseFloat(getTextContent(stmt, 'TxsSummry.TtlCdtNtries.Sum')) || null,
            txs_summry_ttl_dbt_ntries_nb: getTextContent(stmt, 'TxsSummry.TtlDbtNtries.NbOfNtries'),
            txs_summry_ttl_dbt_ntries_sum: parseFloat(getTextContent(stmt, 'TxsSummry.TtlDbtNtries.Sum')) || null,
            stmt_entries: getNestedValue(stmt, 'Ntry'), // Array of Entries
            stmt_addtl_info: getTextContent(stmt, 'AddtlStmtInf'),
        };

        saveCamt053ToDb(camt053DataForDb, mx940Message).catch(err => {
            console.error("Background DB save for camt.053 failed:", err);
        });

        // Determine the uniqueIdentifier for the return object.
        // It should primarily be the account number (equivalent to MT940's tag 25).
        let finalUniqueIdentifier =
            getTextContent(stmt, 'Acct.Id.Othr.Id') || // Check for Other account ID
            getTextContent(stmt, 'Acct.Id.IBAN');     // Then check for IBAN

        // If the account number is not found in the primary MX fields,
        // fall back to the original Tag 20 (Transaction Reference) if available from supplementary data,
        // or a default placeholder.
        if (!finalUniqueIdentifier) {
            finalUniqueIdentifier = getSupplementaryItemValue(appHdr, 'OrigTag20') || 'UNKNOWN_ACCOUNT_MX940';
        }

        // --- MT Block 1 & 2 ---
        let block1 = getSupplementaryItemValue(appHdr, 'OrigBlock1') ||
            `F01${getNestedValue(saaHeaderNode, 'Message.Sender.FullName.X1', 'SENDERBICXXXX').padEnd(12, 'X')}0000000000`;
        let block2 = getSupplementaryItemValue(appHdr, 'OrigBlock2') ||
            `I940${getNestedValue(saaHeaderNode, 'Message.Receiver.FullName.X1', 'RECEIVERBICXX').padEnd(12, 'X')}N`;

        // --- MT Block 4 ---
        let block4 = '\n';

        // :20: Transaction Reference Number
        block4 += `:20:${getSupplementaryItemValue(appHdr, 'OrigTag20') || getTextContent(camtDoc, 'BkToCstmrStmt.GrpHdr.MsgId').split('_')[1] || 'UNKNOWNREF'}\n`;

        // :25: Account Identification
        const acctId = getTextContent(stmt, 'Acct.Id.Othr.Id') || getTextContent(stmt, 'Acct.Id.IBAN');
        if (acctId) block4 += `:25:${acctId}\n`;

        // :28C: Statement Number / Sequence Number
        const stmtId = getTextContent(stmt, 'Id');
        const lglSeqNb = getTextContent(stmt, 'LglSeqNb');
        if (stmtId && lglSeqNb) { // MT28C usually has both
            block4 += `:28C:${lglSeqNb}/${stmtId.split('/')[1] || '1'}\n`; // Assuming StmtId might contain page
        } else if (stmtId) {
            block4 += `:28C:${stmtId}\n`;
        }


        // Balances (:60F:, :62F:, :64:)
        const balances = Array.isArray(stmt.Bal) ? stmt.Bal : (stmt.Bal ? [stmt.Bal] : []);
        const openingBalanceNode = balances.find(b => getTextContent(b, 'Tp.CdOrPrtry.Cd') === 'OPBD');
        if (openingBalanceNode) block4 += buildMt940BalanceField('60F', openingBalanceNode);

        // Statement Lines (:61: and :86:)
        const entries = Array.isArray(stmt.Ntry) ? stmt.Ntry : (stmt.Ntry ? [stmt.Ntry] : []);
        for (const entry of entries) {
            const statementLineValue = buildMt940StatementLineValue(entry);
            if (statementLineValue) {
                block4 += `:61:${statementLineValue}\n`;
            }
            // Corrected path to retrieve :86: content from RmtInf.Ustrd
            const rmtInfUstrd = getTextContent(entry, 'NtryDtls.TxDtls.RmtInf.Ustrd');
            if (rmtInfUstrd) {
                // MT86 can have multiple lines, max 6x65 chars.
                // This basic mapping takes the string as is.
                // A more robust solution would split into 65 char lines.
                block4 += `:86:${rmtInfUstrd.substring(0, 390)}\n`; // Max 6*65 = 390
            }
        }

        // Closing Balances
        const closingBookedBalanceNode = balances.find(b => getTextContent(b, 'Tp.CdOrPrtry.Cd') === 'CLBD');
        const interimBookedBalanceNode = balances.find(b => getTextContent(b, 'Tp.CdOrPrtry.Cd') === 'ITBD'); // Look for ITBD
        const closingAvailableBalanceNode = balances.find(b => getTextContent(b, 'Tp.CdOrPrtry.Cd') === 'CLAV');

        // MT940 can have :62F: (Closing Booked) or :62M: (Closing Interim Booked)
        // We'll map CLBD to :62F:
        if (closingBookedBalanceNode) {
            block4 += buildMt940BalanceField('62F', closingBookedBalanceNode);
        }

        if (interimBookedBalanceNode) { // Map ITBD to :62M:
            block4 += buildMt940BalanceField('62M', interimBookedBalanceNode);
        }

        // MT940 :64: (Closing Available Balance)
        if (closingAvailableBalanceNode) {
            block4 += buildMt940BalanceField('64', closingAvailableBalanceNode);
        }

        // Optional: :65: Forward Available Balance

        const mt940 = `{1:${block1}}{2:${block2}}{4:${block4.trimEnd()}\n-}`;

        return {
            message: mt940,
            uniqueIdentifier: finalUniqueIdentifier,
            convertedFrom: 'MX940', // or MX (camt.053)
            convertedTo: 'MT940',
            status: 'success',
            error: null
        };

    } catch (error) {
        console.error(`Failed to convert MX camt.053 to MT940: ${error.message}`, error.stack);
        return {
            message: null,
            uniqueIdentifier: finalUniqueIdentifier,
            convertedFrom: 'MX940',
            convertedTo: 'MT940',
            status: 'failed',
            error: `MX (camt.053) to MT940 Conversion Error: ${error.message}`
        };
    }
}
