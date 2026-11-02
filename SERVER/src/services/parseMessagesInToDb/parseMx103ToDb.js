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

export const parseMx103ToDb = async (mx103Message) => {
    try {
        const parser = new xml2js.Parser({
            explicitArray: false,
            tagNameProcessors: [xml2js.processors.stripPrefix],
            attrNameProcessors: [xml2js.processors.stripPrefix],
        });
        const result = await parser.parseStringPromise(mx103Message);

        const dataPDU = result.DataPDU;
        if (!dataPDU) throw new Error('Invalid MX message: Missing Saa:DataPDU root element');

        const saaHeaderNode = dataPDU.Header;
        const bodyNode = dataPDU.Body;
        if (!saaHeaderNode || !bodyNode) throw new Error('Invalid MX message: Missing Saa:Header or Saa:Body');

        const appHdr = bodyNode.AppHdr;
        const pacsDoc = bodyNode.Document;
        if (!appHdr) throw new Error('Invalid MX message: Missing AppHdr');
        if (!pacsDoc || !pacsDoc.FIToFICstmrCdtTrf) throw new Error('Invalid MX message: Missing Document or FIToFICstmrCdtTrf');

        const creditTransfer = pacsDoc.FIToFICstmrCdtTrf;
        const paymentInfo = creditTransfer.CdtTrfTxInf;
        if (!paymentInfo) throw new Error('Invalid MX message: Missing CdtTrfTxInf');

        // --- Prepare data for database insertion ---
        let allInstrInf = [];
        let instrForNxtAgtElementsForDb = getNestedValue(paymentInfo, 'InstrForNxtAgt', []);
        instrForNxtAgtElementsForDb = Array.isArray(instrForNxtAgtElementsForDb) ? instrForNxtAgtElementsForDb : (instrForNxtAgtElementsForDb ? [instrForNxtAgtElementsForDb] : []);
        instrForNxtAgtElementsForDb.forEach(instrElem => {
            const instrInfContent = getTextContent(instrElem, 'InstrInf');
            if (instrInfContent) {
                allInstrInf.push(instrInfContent.trim());
            }
        });
        const instrForNxtAgtValueForDb = allInstrInf.length > 0 ? allInstrInf.join(' ') : null;

        const pacs008DataForDb = {
            ah_biz_msg_idr: getTextContent(appHdr, 'BizMsgIdr'),
            ah_msg_def_idr: getTextContent(appHdr, 'MsgDefIdr'),
            ah_biz_svc: getTextContent(appHdr, 'BizSvc'),
            ah_cre_dt: getTextContent(appHdr, 'CreDt') ? new Date(getTextContent(appHdr, 'CreDt')) : null,
            saa_sndr_ref: getTextContent(saaHeaderNode, 'Message.SenderReference'),
            saa_msg_idr: getTextContent(saaHeaderNode, 'Message.MessageIdentifier'),
            saa_sndr_bic: getNestedValue(saaHeaderNode, 'Message.Sender.FullName.X1'),
            saa_rcvr_bic: getNestedValue(saaHeaderNode, 'Message.Receiver.FullName.X1'),
            grp_hdr_msg_id: getTextContent(creditTransfer, 'GrpHdr.MsgId'),
            grp_hdr_cre_dt_tm: getTextContent(creditTransfer, 'GrpHdr.CreDtTm') ? new Date(getTextContent(creditTransfer, 'GrpHdr.CreDtTm')) : null,
            grp_hdr_nb_of_txs: parseInt(getTextContent(creditTransfer, 'GrpHdr.NbOfTxs'), 10) || null,
            grp_hdr_sttlm_mtd: getTextContent(creditTransfer, 'GrpHdr.SttlmInf.SttlmMtd'),
            instr_id: getTextContent(paymentInfo, 'PmtId.InstrId'),
            end_to_end_id: getTextContent(paymentInfo, 'PmtId.EndToEndId'),
            tx_id: getTextContent(paymentInfo, 'PmtId.TxId'),
            uetr: getTextContent(paymentInfo, 'PmtId.UETR'),
            pmt_tp_inf_instr_prty: getTextContent(paymentInfo, 'PmtTpInf.InstrPrty.Cd'),
            pmt_tp_inf_svc_lvl_cd: getTextContent(paymentInfo, 'PmtTpInf.SvcLvl.Cd'),
            pmt_tp_inf_svc_lvl_prtry: getTextContent(paymentInfo, 'PmtTpInf.SvcLvl.Prtry'),
            pmt_tp_inf_lcl_instrm_cd: getTextContent(paymentInfo, 'PmtTpInf.LclInstrm.Cd'),
            pmt_tp_inf_lcl_instrm_prtry: getTextContent(paymentInfo, 'PmtTpInf.LclInstrm.Prtry'),
            pmt_tp_inf_ctgy_purp_cd: getTextContent(paymentInfo, 'PmtTpInf.CtgyPurp.Cd'),
            pmt_tp_inf_ctgy_purp_prtry: getTextContent(paymentInfo, 'PmtTpInf.CtgyPurp.Prtry'),
            intr_bk_sttlm_amt: parseFloat(getTextContent(paymentInfo, 'IntrBkSttlmAmt')) || null,
            intr_bk_sttlm_ccy: getAttribute(paymentInfo, 'IntrBkSttlmAmt', 'Ccy'),
            intr_bk_sttlm_dt: getTextContent(paymentInfo, 'IntrBkSttlmDt') ? new Date(getTextContent(paymentInfo, 'IntrBkSttlmDt')) : null,
            instd_amt: parseFloat(getTextContent(paymentInfo, 'InstdAmt')) || null,
            instd_ccy: getAttribute(paymentInfo, 'InstdAmt', 'Ccy'),
            chrg_br: getTextContent(paymentInfo, 'ChrgBr'),
            chrgs_inf: getNestedValue(paymentInfo, 'ChrgsInf'),
            instg_agt_bic: getTextContent(paymentInfo, 'InstgAgt.FinInstnId.BICFI'),
            instg_agt_nm_adr: getNestedValue(paymentInfo, 'InstgAgt.FinInstnId.NmAndAdr'),
            instg_agt_acct_id_othr: getTextContent(paymentInfo, 'InstgAgtAcct.Id.Othr.Id'),
            instg_agt_acct_id_iban: getTextContent(paymentInfo, 'InstgAgtAcct.Id.IBAN'),
            instd_agt_bic: getTextContent(paymentInfo, 'InstdAgt.FinInstnId.BICFI'),
            instd_agt_nm_adr: getNestedValue(paymentInfo, 'InstdAgt.FinInstnId.NmAndAdr'),
            instd_agt_acct_id_othr: getTextContent(paymentInfo, 'InstdAgtAcct.Id.Othr.Id'),
            instd_agt_acct_id_iban: getTextContent(paymentInfo, 'InstdAgtAcct.Id.IBAN'),
            dbtr_agt_bic: getTextContent(paymentInfo, 'DbtrAgt.FinInstnId.BICFI'),
            dbtr_agt_nm_adr: getNestedValue(paymentInfo, 'DbtrAgt.FinInstnId.NmAndAdr'),
            dbtr_agt_acct_id_othr: getTextContent(paymentInfo, 'DbtrAgtAcct.Id.Othr.Id'),
            dbtr_agt_acct_id_iban: getTextContent(paymentInfo, 'DbtrAgtAcct.Id.IBAN'),
            cdtr_agt_bic: getTextContent(paymentInfo, 'CdtrAgt.FinInstnId.BICFI'),
            cdtr_agt_nm_adr: getNestedValue(paymentInfo, 'CdtrAgt.FinInstnId.NmAndAdr'),
            cdtr_agt_acct_id_othr: getTextContent(paymentInfo, 'CdtrAgtAcct.Id.Othr.Id'),
            cdtr_agt_acct_id_iban: getTextContent(paymentInfo, 'CdtrAgtAcct.Id.IBAN'),
            intrmy_agt1_bic: getTextContent(paymentInfo, 'IntrmyAgt1.FinInstnId.BICFI'),
            intrmy_agt1_nm_adr: getNestedValue(paymentInfo, 'IntrmyAgt1.FinInstnId.NmAndAdr'),
            intrmy_agt1_acct_id_othr: getTextContent(paymentInfo, 'IntrmyAgt1Acct.Id.Othr.Id'),
            intrmy_agt1_acct_id_iban: getTextContent(paymentInfo, 'IntrmyAgt1Acct.Id.IBAN'),
            prvs_instg_agts: getNestedValue(paymentInfo, 'PrvsInstgAgt'),
            dbtr_nm: getTextContent(paymentInfo, 'Dbtr.Nm'),
            dbtr_pstl_adr: getNestedValue(paymentInfo, 'Dbtr.PstlAdr'),
            dbtr_id: getNestedValue(paymentInfo, 'Dbtr.Id'),
            dbtr_acct_id_othr: getTextContent(paymentInfo, 'DbtrAcct.Id.Othr.Id'),
            dbtr_acct_id_iban: getTextContent(paymentInfo, 'DbtrAcct.Id.IBAN'),
            cdtr_nm: getTextContent(paymentInfo, 'Cdtr.Nm'),
            cdtr_pstl_adr: getNestedValue(paymentInfo, 'Cdtr.PstlAdr'),
            cdtr_id: getNestedValue(paymentInfo, 'Cdtr.Id'),
            cdtr_acct_id_othr: getTextContent(paymentInfo, 'CdtrAcct.Id.Othr.Id'),
            cdtr_acct_id_iban: getTextContent(paymentInfo, 'CdtrAcct.Id.IBAN'),
            rmt_inf_ustrd: Array.isArray(getNestedValue(paymentInfo, 'RmtInf.Ustrd')) ? getNestedValue(paymentInfo, 'RmtInf.Ustrd').join('\n') : getTextContent(paymentInfo, 'RmtInf.Ustrd'),
            rmt_inf_strd: getNestedValue(paymentInfo, 'RmtInf.Strd'),
            instr_for_nxt_agt: instrForNxtAgtValueForDb,
            instr_for_cdtr_agt: getTextContent(paymentInfo, 'InstrForCdtrAgt.InstrInf'),
        };

        const dbClient = pgConnectionConfig;
        if (!dbClient) {
            console.warn('Database client not available. Skipping database save for MX103 (pacs.008).');
            // Decide if you want to return an error or a specific status
            return { success: false, error: 'Database client not available.' };
        }

        const query = `
            INSERT INTO TB_PARSE_MX103_TO_DB (
                ah_biz_msg_idr, ah_msg_def_idr, ah_biz_svc, ah_cre_dt,
                saa_sndr_ref, saa_msg_idr, saa_sndr_bic, saa_rcvr_bic,
                grp_hdr_msg_id, grp_hdr_cre_dt_tm, grp_hdr_nb_of_txs, grp_hdr_sttlm_mtd,
                instr_id, end_to_end_id, tx_id, uetr,
                pmt_tp_inf_instr_prty, pmt_tp_inf_svc_lvl_cd, pmt_tp_inf_svc_lvl_prtry,
                pmt_tp_inf_lcl_instrm_cd, pmt_tp_inf_lcl_instrm_prtry,
                pmt_tp_inf_ctgy_purp_cd, pmt_tp_inf_ctgy_purp_prtry,
                intr_bk_sttlm_amt, intr_bk_sttlm_ccy, intr_bk_sttlm_dt,
                instd_amt, instd_ccy,
                chrg_br, chrgs_inf,
                instg_agt_bic, instg_agt_nm_adr, instg_agt_acct_id_othr, instg_agt_acct_id_iban,
                instd_agt_bic, instd_agt_nm_adr, instd_agt_acct_id_othr, instd_agt_acct_id_iban,
                dbtr_agt_bic, dbtr_agt_nm_adr, dbtr_agt_acct_id_othr, dbtr_agt_acct_id_iban,
                cdtr_agt_bic, cdtr_agt_nm_adr, cdtr_agt_acct_id_othr, cdtr_agt_acct_id_iban,
                intrmy_agt1_bic, intrmy_agt1_nm_adr, intrmy_agt1_acct_id_othr, intrmy_agt1_acct_id_iban,
                prvs_instg_agts,
                dbtr_nm, dbtr_pstl_adr, dbtr_id, dbtr_acct_id_othr, dbtr_acct_id_iban,
                cdtr_nm, cdtr_pstl_adr, cdtr_id, cdtr_acct_id_othr, cdtr_acct_id_iban,
                rmt_inf_ustrd, rmt_inf_strd, instr_for_nxt_agt, instr_for_cdtr_agt,
                raw_xml, created_at
            ) VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
                $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29,
                $30, $31, $32, $33, $34, $35, $36, $37, $38, $39, $40, $41, $42, $43,
                $44, $45, $46, $47, $48, $49, $50, $51, $52, $53, $54, $55, $56, $57,
                $58, $59, $60, $61, $62, $63, $64, $65, $66, NOW()
            )
            ON CONFLICT (grp_hdr_msg_id) DO NOTHING
            RETURNING mx103_id;
        `;

        const values = [
            pacs008DataForDb.ah_biz_msg_idr, pacs008DataForDb.ah_msg_def_idr, pacs008DataForDb.ah_biz_svc, pacs008DataForDb.ah_cre_dt,
            pacs008DataForDb.saa_sndr_ref, pacs008DataForDb.saa_msg_idr, pacs008DataForDb.saa_sndr_bic, pacs008DataForDb.saa_rcvr_bic,
            pacs008DataForDb.grp_hdr_msg_id, pacs008DataForDb.grp_hdr_cre_dt_tm, pacs008DataForDb.grp_hdr_nb_of_txs, pacs008DataForDb.grp_hdr_sttlm_mtd,
            pacs008DataForDb.instr_id, pacs008DataForDb.end_to_end_id, pacs008DataForDb.tx_id, pacs008DataForDb.uetr,
            pacs008DataForDb.pmt_tp_inf_instr_prty, pacs008DataForDb.pmt_tp_inf_svc_lvl_cd, pacs008DataForDb.pmt_tp_inf_svc_lvl_prtry,
            pacs008DataForDb.pmt_tp_inf_lcl_instrm_cd, pacs008DataForDb.pmt_tp_inf_lcl_instrm_prtry,
            pacs008DataForDb.pmt_tp_inf_ctgy_purp_cd, pacs008DataForDb.pmt_tp_inf_ctgy_purp_prtry,
            pacs008DataForDb.intr_bk_sttlm_amt, pacs008DataForDb.intr_bk_sttlm_ccy, pacs008DataForDb.intr_bk_sttlm_dt,
            pacs008DataForDb.instd_amt, pacs008DataForDb.instd_ccy,
            pacs008DataForDb.chrg_br, JSON.stringify(pacs008DataForDb.chrgs_inf || null),
            pacs008DataForDb.instg_agt_bic, JSON.stringify(pacs008DataForDb.instg_agt_nm_adr || null), pacs008DataForDb.instg_agt_acct_id_othr, pacs008DataForDb.instg_agt_acct_id_iban,
            pacs008DataForDb.instd_agt_bic, JSON.stringify(pacs008DataForDb.instd_agt_nm_adr || null), pacs008DataForDb.instd_agt_acct_id_othr, pacs008DataForDb.instd_agt_acct_id_iban,
            pacs008DataForDb.dbtr_agt_bic, JSON.stringify(pacs008DataForDb.dbtr_agt_nm_adr || null), pacs008DataForDb.dbtr_agt_acct_id_othr, pacs008DataForDb.dbtr_agt_acct_id_iban,
            pacs008DataForDb.cdtr_agt_bic, JSON.stringify(pacs008DataForDb.cdtr_agt_nm_adr || null), pacs008DataForDb.cdtr_agt_acct_id_othr, pacs008DataForDb.cdtr_agt_acct_id_iban,
            pacs008DataForDb.intrmy_agt1_bic, JSON.stringify(pacs008DataForDb.intrmy_agt1_nm_adr || null), pacs008DataForDb.intrmy_agt1_acct_id_othr, pacs008DataForDb.intrmy_agt1_acct_id_iban,
            JSON.stringify(pacs008DataForDb.prvs_instg_agts || null),
            pacs008DataForDb.dbtr_nm, JSON.stringify(pacs008DataForDb.dbtr_pstl_adr || null), JSON.stringify(pacs008DataForDb.dbtr_id || null), pacs008DataForDb.dbtr_acct_id_othr, pacs008DataForDb.dbtr_acct_id_iban,
            pacs008DataForDb.cdtr_nm, JSON.stringify(pacs008DataForDb.cdtr_pstl_adr || null), JSON.stringify(pacs008DataForDb.cdtr_id || null), pacs008DataForDb.cdtr_acct_id_othr, pacs008DataForDb.cdtr_acct_id_iban,
            pacs008DataForDb.rmt_inf_ustrd, JSON.stringify(pacs008DataForDb.rmt_inf_strd || null), pacs008DataForDb.instr_for_nxt_agt, pacs008DataForDb.instr_for_cdtr_agt,
            mx103Message // raw_xml
        ];

        const dbResult = await dbClient.query(query, values);

        if (dbResult.rowCount > 0 && dbResult.rows[0].mx103_id) {
            console.log('MX103 (pacs.008) message saved to database with GrpHdr.MsgId:', pacs008DataForDb.grp_hdr_msg_id, 'and mx103_id:', dbResult.rows[0].mx103_id);
            return {
                success: true,
                message: 'MX103 message parsed and stored successfully.',
                mx103Id: dbResult.rows[0].mx103_id,
                parsedData: pacs008DataForDb
            };
        } else if (dbResult.rowCount === 0) {
             console.log('MX103 (pacs.008) message with GrpHdr.MsgId:', pacs008DataForDb.grp_hdr_msg_id, 'already exists or insert failed silently due to ON CONFLICT DO NOTHING.');
            return {
                success: true, // Or false, depending on how you want to treat "already exists"
                message: 'MX103 message already exists or insert was ignored due to conflict.',
                mx103Id: null, // No new ID was generated
                parsedData: pacs008DataForDb
            };
        } else {
            throw new Error("Failed to insert MX103 message into database, no ID returned and not an explicit conflict.");
        }

    } catch (error) {
        console.error(`Error in parseMx103ToDb: ${error.message}`, error.stack);
        return {
            success: false,
            error: `Failed to parse and store MX103 message: ${error.message}`
        };
    }
}
