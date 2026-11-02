import xml2js from 'xml2js';
import { pgConnectionConfig } from '../../utilities/pgConnectionConfig.js';

// Helper function to safely get nested properties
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

// Helper function to get attribute value
const getAttribute = (obj, path, attrName, defaultValue = null) => {
    const element = getNestedValue(obj, path, null);
    if (typeof element === 'object' && element !== null && element.$ && element.$[attrName] !== undefined) {
        return element.$[attrName];
    }
    return defaultValue;
};

// Helper function to get text content ('_') from an element node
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

export const parseMx940ToDb = async (mx940Message) => {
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
            throw new Error('Invalid MX message: Missing Document, BkToCstmrStmt, or Stmt (camt.053)');
        }

        const bkToCstmrStmtNode = camtDoc.BkToCstmrStmt;
        const stmt = bkToCstmrStmtNode.Stmt; // Assuming single statement for simplicity, adjust if multiple statements per message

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

        const dbClient = pgConnectionConfig;
        if (!dbClient) {
            console.warn('Database client not available. Skipping database save for MX940 (camt.053).');
            return { success: false, error: 'Database client not available.' };
        }

        const query = `
            INSERT INTO TB_PARSE_MX940_TO_DB (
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
            ON CONFLICT (grp_hdr_msg_id, stmt_id) DO NOTHING
            RETURNING mx940_id;
        `;

        const values = [
            camt053DataForDb.ah_biz_msg_idr, camt053DataForDb.ah_msg_def_idr, camt053DataForDb.ah_biz_svc, camt053DataForDb.ah_cre_dt,
            camt053DataForDb.saa_sndr_ref, camt053DataForDb.saa_msg_idr, camt053DataForDb.saa_sndr_bic, camt053DataForDb.saa_rcvr_bic,
            camt053DataForDb.grp_hdr_msg_id, camt053DataForDb.grp_hdr_cre_dt_tm,
            camt053DataForDb.stmt_id, camt053DataForDb.stmt_elctrnc_seq_nb, camt053DataForDb.stmt_lgl_seq_nb, camt053DataForDb.stmt_cre_dt_tm,
            camt053DataForDb.stmt_fr_to_dt_fr_dt_tm, camt053DataForDb.stmt_fr_to_dt_to_dt_tm,
            camt053DataForDb.acct_id_iban, camt053DataForDb.acct_id_othr, camt053DataForDb.acct_ccy, camt053DataForDb.acct_nm,
            camt053DataForDb.acct_ownr_nm, JSON.stringify(camt053DataForDb.acct_ownr_id || null),
            camt053DataForDb.acct_svcr_bic, JSON.stringify(camt053DataForDb.acct_svcr_nm_adr || null),
            JSON.stringify(camt053DataForDb.stmt_balances || null),
            camt053DataForDb.txs_summry_ttl_ntries_nb, camt053DataForDb.txs_summry_ttl_ntries_sum,
            camt053DataForDb.txs_summry_ttl_cdt_ntries_nb, camt053DataForDb.txs_summry_ttl_cdt_ntries_sum,
            camt053DataForDb.txs_summry_ttl_dbt_ntries_nb, camt053DataForDb.txs_summry_ttl_dbt_ntries_sum,
            JSON.stringify(camt053DataForDb.stmt_entries || null), camt053DataForDb.stmt_addtl_info,
            mx940Message // raw_xml
        ];

        const dbResult = await dbClient.query(query, values);

        if (dbResult.rowCount > 0 && dbResult.rows[0].mx940_id) {
            console.log('MX940 (camt.053) message saved to database with GrpHdr.MsgId:', camt053DataForDb.grp_hdr_msg_id, 'Stmt.Id:', camt053DataForDb.stmt_id, 'and mx940_id:', dbResult.rows[0].mx940_id);
            return {
                success: true,
                message: 'MX940 (camt.053) message parsed and stored successfully.',
                mx940Id: dbResult.rows[0].mx940_id,
                parsedData: camt053DataForDb
            };
        } else if (dbResult.rowCount === 0) {
            console.log('MX940 (camt.053) message with GrpHdr.MsgId:', camt053DataForDb.grp_hdr_msg_id, 'and Stmt.Id:', camt053DataForDb.stmt_id, 'already exists or insert failed silently due to ON CONFLICT DO NOTHING.');
            return {
                success: true, // Or false, depending on how you want to treat "already exists"
                message: 'MX940 (camt.053) message already exists or insert was ignored due to conflict.',
                mx940Id: null,
                parsedData: camt053DataForDb
            };
        } else {
            throw new Error("Failed to insert MX940 (camt.053) message into database, no ID returned and not an explicit conflict.");
        }

    } catch (error) {
        console.error(`Error in parseMx940ToDb: ${error.message}`, error.stack);
        return {
            success: false,
            error: `Failed to parse and store MX940 (camt.053) message: ${error.message}`
        };
    }
}
