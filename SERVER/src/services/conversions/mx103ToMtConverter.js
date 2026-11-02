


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
