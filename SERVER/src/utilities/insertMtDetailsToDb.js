import { pgConnectionConfig } from './pgConnectionConfig.js';

/**
 * Insert parsed MT message details into the database
 * @param {Object} mtDetails - Parsed MT details object
 * @param {string} mtDetails.fileName - Name of the source MT file
 * @param {string} mtDetails.filePath - Full path to the source MT file
 * @param {string} mtDetails.messageType - Type of MT message (e.g., 'MT103', 'MT202', 'MT940')
 * @param {string} mtDetails.messageId - Message ID from the MT message
 * @param {string} mtDetails.transactionReference - Transaction reference (Field 20)
 * @param {string} mtDetails.relatedReference - Related reference (Field 21)
 * @param {string} mtDetails.valueDate - Value date
 * @param {number|string} mtDetails.amount - Transaction amount
 * @param {string} mtDetails.currency - Currency code (ISO 4217)
 * @param {string} mtDetails.orderingCustomer - Ordering customer (Field 50)
 * @param {string} mtDetails.orderingInstitution - Ordering institution (Field 52)
 * @param {string} mtDetails.beneficiaryCustomer - Beneficiary customer (Field 59)
 * @param {string} mtDetails.beneficiaryInstitution - Beneficiary institution (Field 57)
 * @param {string} mtDetails.senderBic - Sender BIC from Block 1
 * @param {string} mtDetails.receiverBic - Receiver BIC from Block 2
 * @param {string} mtDetails.intermediaryBic - Intermediary institution BIC (Field 56)
 * @param {string} mtDetails.accountWithInstitution - Account with institution (Field 57)
 * @param {string} mtDetails.remittanceInfo - Remittance information (Field 70)
 * @param {string} mtDetails.detailsOfCharges - Details of charges (Field 71A)
 * @param {string} mtDetails.transactionStatus - Transaction status
 * @param {string} mtDetails.rawContent - Complete MT message content
 * @returns {Promise<Object>} Result object with wasSuccessful flag and message
 */
export const insertMtDetailsToDb = async (mtDetails) => {
    const dbClient = pgConnectionConfig;

    if (!dbClient) {
        console.error('[insertMtDetailsToDb] Database client not available');
        return {
            wasSuccessful: false,
            errorMessage: 'Database client not available',
            data: null
        };
    }

    try {
        const {
            fileName,
            filePath = null,
            messageType = null,
            messageId = null,
            transactionReference = null,
            relatedReference = null,
            valueDate = null,
            amount = null,
            currency = null,
            orderingCustomer = null,
            orderingInstitution = null,
            beneficiaryCustomer = null,
            beneficiaryInstitution = null,
            senderBic = null,
            receiverBic = null,
            intermediaryBic = null,
            accountWithInstitution = null,
            remittanceInfo = null,
            detailsOfCharges = null,
            transactionStatus = null,
            rawContent = null
        } = mtDetails;

        // Validate required fields
        if (!fileName) {
            return {
                wasSuccessful: false,
                errorMessage: 'fileName is required',
                data: null
            };
        }

        const insertQuery = `
            INSERT INTO TB_MT_DETAILS (
                file_name,
                file_path,
                message_type,
                message_id,
                transaction_reference,
                related_reference,
                value_date,
                amount,
                currency,
                ordering_customer,
                ordering_institution,
                beneficiary_customer,
                beneficiary_institution,
                sender_bic,
                receiver_bic,
                intermediary_bic,
                account_with_institution,
                remittance_info,
                details_of_charges,
                transaction_status,
                raw_content,
                is_printed
            ) VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
                $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22
            )
            RETURNING mt_id, created_at;
        `;

        // DEBUG: Log the message type before insert
        console.log(`\n[insertMtDetailsToDb] ========== BEFORE DATABASE INSERT ==========`);
        console.log(`[insertMtDetailsToDb] File Name: ${fileName}`);
        console.log(`[insertMtDetailsToDb] Message Type (ABOUT TO INSERT): ${messageType}`);
        console.log(`[insertMtDetailsToDb] File Path: ${filePath}`);
        console.log(`[insertMtDetailsToDb] Currency: ${currency}`);
        console.log(`[insertMtDetailsToDb] Amount: ${amount}`);
        console.log(`[insertMtDetailsToDb] Transaction Reference: ${transactionReference}`);
        console.log(`[insertMtDetailsToDb] ==========================================\n`);

        const values = [
            fileName,
            filePath,
            messageType,
            messageId,
            transactionReference,
            relatedReference,
            valueDate,
            amount ? parseFloat(amount) : null,
            currency,
            orderingCustomer,
            orderingInstitution,
            beneficiaryCustomer,
            beneficiaryInstitution,
            senderBic,
            receiverBic,
            intermediaryBic,
            accountWithInstitution,
            remittanceInfo,
            detailsOfCharges,
            transactionStatus,
            rawContent,
            'F'  // is_printed = 'F' (NOT printed yet - pending)
        ];

        const result = await dbClient.query(insertQuery, values);

        if (result.rows && result.rows.length > 0) {
            const insertedRow = result.rows[0];
            console.log(`[insertMtDetailsToDb] Successfully inserted MT details for ${fileName} with mt_id: ${insertedRow.mt_id}`);

            return {
                wasSuccessful: true,
                message: `MT details inserted successfully for ${fileName}`,
                data: {
                    mtId: insertedRow.mt_id,
                    createdAt: insertedRow.created_at,
                    fileName
                }
            };
        } else {
            return {
                wasSuccessful: false,
                errorMessage: 'Insert operation did not return any rows',
                data: null
            };
        }

    } catch (error) {
        console.error('[insertMtDetailsToDb] Error inserting MT details:', error.message);
        console.error('[insertMtDetailsToDb] Stack trace:', error.stack);

        return {
            wasSuccessful: false,
            errorMessage: error.message,
            data: null
        };
    }
};

/**
 * Helper function to determine message type from MT content
 * @param {string} mtContent - Raw MT message content
 * @returns {string|null} Message type (e.g., 'MT103', 'MT202', 'MT940') or null
 */
export const detectMtMessageType = (mtContent) => {
    if (!mtContent) {
        console.log(`[detectMtMessageType] ❌ Content is empty/null`);
        return null;
    }

    const contentStart = mtContent.substring(0, 150);
    console.log(`\n[detectMtMessageType] ========== STARTING DETECTION ==========`);
    console.log(`[detectMtMessageType] Content length: ${mtContent.length}`);
    console.log(`[detectMtMessageType] First 150 chars:\n${contentStart}`);

    // PRIORITY 1: Block 2 pattern {2:.NNN
    const block2Match = mtContent.match(/\{2:.(\d{3})/);
    console.log(`[detectMtMessageType] Block2 regex: /\\{2:.(\\d{3})/`);
    console.log(`[detectMtMessageType] Block2 match result:`, block2Match);
    if (block2Match) {
        const typeCode = block2Match[1];
        console.log(`[detectMtMessageType] ✓✓✓ FOUND: MT${typeCode} from Block 2`);
        return `MT${typeCode}`;
    }

    // PRIORITY 2: Block 4 pattern
    const block4Match = mtContent.match(/\{4:\s*:?(\d{3})/);
    console.log(`[detectMtMessageType] Block4 regex: /\\{4:\\s*:?(\\d{3})/`);
    console.log(`[detectMtMessageType] Block4 match result:`, block4Match);
    if (block4Match) {
        const typeCode = block4Match[1];
        console.log(`[detectMtMessageType] ✓ FOUND: MT${typeCode} from Block 4`);
        return `MT${typeCode}`;
    }

    // PRIORITY 3: Field patterns
    console.log(`[detectMtMessageType] Checking field patterns...`);
    if (mtContent.includes(':103:')) {
        console.log(`[detectMtMessageType] ✓ FOUND: MT103 via :103: field`);
        return 'MT103';
    }
    if (mtContent.includes(':202:')) return 'MT202';
    if (mtContent.includes(':940:')) return 'MT940';

    // PRIORITY 4: Last resort
    const mtTypeMatch = mtContent.match(/MT(\d{3})/i);
    console.log(`[detectMtMessageType] MT pattern regex: /MT(\\d{3})/i`);
    console.log(`[detectMtMessageType] MT pattern match result:`, mtTypeMatch);
    if (mtTypeMatch) {
        console.log(`[detectMtMessageType] ✓ FOUND: MT${mtTypeMatch[1]} from MT pattern`);
        return `MT${mtTypeMatch[1]}`;
    }

    console.log(`[detectMtMessageType] ❌ NO MATCH FOUND - RETURNING NULL`);
    console.log(`[detectMtMessageType] ========== END DETECTION ==========\n`);
    return null;
};

/**
 * Build MT details object from parsed data and file information
 * @param {Object} parsedDetails - Parsed MT details from parseMtDetails function
 * @param {string} fileName - Name of the MT file
 * @param {string} filePath - Full path to the MT file
 * @param {string} rawContent - Complete MT message content
 * @returns {Object} MT details object ready for database insertion
 */
export const buildMtDetailsForDb = (parsedDetails, fileName, filePath, rawContent) => {
    const messageType = detectMtMessageType(rawContent);

    return {
        fileName,
        filePath,
        messageType,
        messageId: parsedDetails?.messageId || null,
        transactionReference: parsedDetails?.transactionReference || null,
        relatedReference: parsedDetails?.relatedReference || null,
        valueDate: parsedDetails?.valueDate || null,
        amount: parsedDetails?.amount || null,
        currency: parsedDetails?.currency || null,
        orderingCustomer: parsedDetails?.orderingCustomer || null,
        orderingInstitution: parsedDetails?.orderingInstitution || null,
        beneficiaryCustomer: parsedDetails?.beneficiaryCustomer || null,
        beneficiaryInstitution: parsedDetails?.beneficiaryInstitution || null,
        senderBic: parsedDetails?.senderBic || null,
        receiverBic: parsedDetails?.receiverBic || null,
        intermediaryBic: parsedDetails?.intermediaryBic || null,
        accountWithInstitution: parsedDetails?.accountWithInstitution || null,
        remittanceInfo: parsedDetails?.remittanceInfo || null,
        detailsOfCharges: parsedDetails?.detailsOfCharges || null,
        transactionStatus: parsedDetails?.transactionStatus || null,
        rawContent
    };
};