import xml2js from 'xml2js';
import { pgConnectionConfig } from '../../utilities/pgConnectionConfig.js';

export const parseMx202ToDb = async (mx202Message) => {
    // Helper function to safely get nested properties (copied from other files)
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

    // Helper function to get attribute value (copied from other files)
    const getAttribute = (obj, path, attrName, defaultValue = null) => {
        const element = getNestedValue(obj, path, null);
        if (typeof element === 'object' && element !== null && element.$ && element.$[attrName] !== undefined) {
            return element.$[attrName];
        }
        return defaultValue;
    };

    // Helper function to get text content ('_') from an element node (copied from other files)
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

    try {
        const parser = new xml2js.Parser({
            explicitArray: false,
            tagNameProcessors: [xml2js.processors.stripPrefix],
            attrNameProcessors: [xml2js.processors.stripPrefix],
        });
        const result = await parser.parseStringPromise(mx202Message); // Use the input message

        const dataPDU = result.DataPDU;
        if (!dataPDU) throw new Error('Invalid MX message: Missing Saa:DataPDU root element');

        const saaHeaderNode = dataPDU.Header;
        const bodyNode = dataPDU.Body;
        if (!saaHeaderNode || !bodyNode) throw new Error('Invalid MX message: Missing Saa:Header or Saa:Body');

        const appHdr = bodyNode.AppHdr;
        const pacsDoc = bodyNode.Document;
        if (!appHdr) throw new Error('Invalid MX message: Missing AppHdr');
        // MX202 is pacs.009, not pacs.008 (FIToFICstmrCdtTrf). It's FIToFICdtTrf for pacs.009.
        if (!pacsDoc || !pacsDoc.FIToFICdtTrf) throw new Error('Invalid MX message: Missing Document or FIToFICdtTrf (pacs.009)');

        const fiCreditTransfer = pacsDoc.FIToFICdtTrf; // This is the root for pacs.009
        const paymentInfo = fiCreditTransfer.CdtTrfTxInf; // pacs.009 has CdtTrfTxInf directly under FIToFICdtTrf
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
            intr_bk_sttlm_dt: getTextContent(paymentInfo, 'IntrBkSttlmDt') ? new Date(getTextContent(paymentInfo, 'IntrBkSttlmDt')) : null,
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

        const dbClient = pgConnectionConfig;
        if (!dbClient) {
            console.warn('Database client not available. Skipping database save for MX202 (pacs.009).');
            return { success: false, error: 'Database client not available.' };
        }

        const query = `
            INSERT INTO TB_PARSE_MX202_TO_DB (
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
            ON CONFLICT (grp_hdr_msg_id) DO NOTHING
            RETURNING mx202_id;
        `;

        const values = [
            pacs009DataForDb.ah_biz_msg_idr, pacs009DataForDb.ah_msg_def_idr, pacs009DataForDb.ah_biz_svc, pacs009DataForDb.ah_cre_dt,
            pacs009DataForDb.saa_sndr_ref, pacs009DataForDb.saa_msg_idr, pacs009DataForDb.saa_sndr_bic, pacs009DataForDb.saa_rcvr_bic,
            pacs009DataForDb.grp_hdr_msg_id, pacs009DataForDb.grp_hdr_cre_dt_tm, pacs009DataForDb.grp_hdr_nb_of_txs, pacs009DataForDb.grp_hdr_sttlm_mtd,
            pacs009DataForDb.instr_id, pacs009DataForDb.end_to_end_id, pacs009DataForDb.tx_id, pacs009DataForDb.uetr,
            pacs009DataForDb.pmt_tp_inf_instr_prty, pacs009DataForDb.pmt_tp_inf_svc_lvl_cd, pacs009DataForDb.pmt_tp_inf_svc_lvl_prtry,
            pacs009DataForDb.pmt_tp_inf_lcl_instrm_cd, pacs009DataForDb.pmt_tp_inf_lcl_instrm_prtry,
            pacs009DataForDb.pmt_tp_inf_ctgy_purp_cd, pacs009DataForDb.pmt_tp_inf_ctgy_purp_prtry,
            pacs009DataForDb.intr_bk_sttlm_amt, pacs009DataForDb.intr_bk_sttlm_ccy, pacs009DataForDb.intr_bk_sttlm_dt,
            pacs009DataForDb.instg_agt_bic, JSON.stringify(pacs009DataForDb.instg_agt_nm_adr || null), pacs009DataForDb.instg_agt_acct_id_othr, pacs009DataForDb.instg_agt_acct_id_iban,
            pacs009DataForDb.instd_agt_bic, JSON.stringify(pacs009DataForDb.instd_agt_nm_adr || null), pacs009DataForDb.instd_agt_acct_id_othr, pacs009DataForDb.instd_agt_acct_id_iban,
            pacs009DataForDb.intrmy_agt1_bic, JSON.stringify(pacs009DataForDb.intrmy_agt1_nm_adr || null), pacs009DataForDb.intrmy_agt1_acct_id_othr, pacs009DataForDb.intrmy_agt1_acct_id_iban,
            pacs009DataForDb.cdtr_agt_bic, JSON.stringify(pacs009DataForDb.cdtr_agt_nm_adr || null), pacs009DataForDb.cdtr_agt_acct_id_othr, pacs009DataForDb.cdtr_agt_acct_id_iban,
            JSON.stringify(pacs009DataForDb.prvs_instg_agts || null),
            pacs009DataForDb.instr_for_nxt_agt,
            JSON.stringify(pacs009DataForDb.undrlyg_cstmr_cdt_trf || null),
            mx202Message // raw_xml
        ];

        const dbResult = await dbClient.query(query, values);

        if (dbResult.rowCount > 0 && dbResult.rows[0].mx202_id) {
            console.log('MX202 (pacs.009) message saved to database with GrpHdr.MsgId:', pacs009DataForDb.grp_hdr_msg_id, 'and mx202_id:', dbResult.rows[0].mx202_id);
            return {
                success: true,
                message: 'MX202 message parsed and stored successfully.',
                mx202Id: dbResult.rows[0].mx202_id,
                parsedData: pacs009DataForDb
            };
        } else if (dbResult.rowCount === 0) {
             console.log('MX202 (pacs.009) message with GrpHdr.MsgId:', pacs009DataForDb.grp_hdr_msg_id, 'already exists or insert failed silently due to ON CONFLICT DO NOTHING.');
            return {
                success: true, // Or false, depending on how you want to treat "already exists"
                message: 'MX202 message already exists or insert was ignored due to conflict.',
                mx202Id: null, // No new ID was generated
                parsedData: pacs009DataForDb
            };
        }
         else {
            throw new Error("Failed to insert MX202 message into database, no ID returned and not an explicit conflict.");
        }

    } catch (error) {
        console.error(`Error in parseMx202ToDb: ${error.message}`, error.stack);
        return {
            success: false,
            error: `Failed to parse and store MX202 message: ${error.message}`
        };
    }
}
