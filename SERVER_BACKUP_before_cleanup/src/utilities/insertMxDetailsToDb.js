import { pgConnectionConfig } from './pgConnectionConfig.js';

/**
 * Insert parsed MX message details into the database
 * @param {Object} mxDetails - Parsed MX details object
 * @param {string} mxDetails.fileName - Name of the source XML file
 * @param {string} mxDetails.filePath - Full path to the source XML file
 * @param {string} mxDetails.messageType - Type of MX message (e.g., 'pacs.008', 'pacs.009', 'camt.053')
 * @param {string} mxDetails.messageId - Message ID from the MX message
 * @param {string} mxDetails.instructionId - Instruction ID
 * @param {string} mxDetails.endToEndId - End-to-End ID
 * @param {string} mxDetails.transactionId - Transaction ID (optional)
 * @param {number|string} mxDetails.amount - Transaction amount
 * @param {string} mxDetails.currency - Currency code (ISO 4217)
 * @param {string} mxDetails.debtorName - Debtor/Sender name
 * @param {string} mxDetails.debtorAccount - Debtor account number
 * @param {string} mxDetails.debtorBic - Debtor BIC code
 * @param {string} mxDetails.creditorName - Creditor/Beneficiary name
 * @param {string} mxDetails.creditorAccount - Creditor account number
 * @param {string} mxDetails.creditorBic - Creditor BIC code
 * @param {string} mxDetails.bicSender - Sender BIC from AppHdr
 * @param {string} mxDetails.bicReceiver - Receiver BIC from AppHdr
 * @param {string} mxDetails.purposeCode - Purpose code
 * @param {string} mxDetails.transactionStatus - Transaction status
 * @param {string} mxDetails.settlementDate - Settlement date
 * @param {string} mxDetails.rawXml - Complete XML content
 * @returns {Promise<Object>} Result object with wasSuccessful flag and message
 */
export const insertMxDetailsToDb = async (mxDetails) => {
    const dbClient = pgConnectionConfig;

    if (!dbClient) {
        console.error('[insertMxDetailsToDb] Database client not available');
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
            instructionId = null,
            endToEndId = null,
            transactionId = null,
            amount = null,
            currency = null,
            debtorName = null,
            debtorAccount = null,
            debtorBic = null,
            creditorName = null,
            creditorAccount = null,
            creditorBic = null,
            bicSender = null,
            bicReceiver = null,
            purposeCode = null,
            transactionStatus = null,
            settlementDate = null,
            rawXml = null
        } = mxDetails;

        // Validate required fields
        if (!fileName) {
            return {
                wasSuccessful: false,
                errorMessage: 'fileName is required',
                data: null
            };
        }

        const insertQuery = `
            INSERT INTO TB_MX_DETAILS (
                file_name,
                file_path,
                message_type,
                message_id,
                instruction_id,
                end_to_end_id,
                transaction_id,
                amount,
                currency,
                debtor_name,
                debtor_account,
                debtor_bic,
                creditor_name,
                creditor_account,
                creditor_bic,
                bic_sender,
                bic_receiver,
                purpose_code,
                transaction_status,
                settlement_date,
                raw_xml,
                is_printed
            ) VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
                $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22
            )
            RETURNING mx_id, created_at;
        `;

        const values = [
            fileName,
            filePath,
            messageType,
            messageId,
            instructionId,
            endToEndId,
            transactionId,
            amount ? parseFloat(amount) : null,
            currency,
            debtorName,
            debtorAccount,
            debtorBic,
            creditorName,
            creditorAccount,
            creditorBic,
            bicSender,
            bicReceiver,
            purposeCode,
            transactionStatus,
            settlementDate,
            rawXml,
            'T'  // is_printed = 'T' (NOT printed yet - pending)
        ];

        const result = await dbClient.query(insertQuery, values);

        if (result.rows && result.rows.length > 0) {
            const insertedRow = result.rows[0];
            console.log(`[insertMxDetailsToDb] Successfully inserted MX details for ${fileName} with mx_id: ${insertedRow.mx_id}`);

            return {
                wasSuccessful: true,
                message: `MX details inserted successfully for ${fileName}`,
                data: {
                    mxId: insertedRow.mx_id,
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
        console.error('[insertMxDetailsToDb] Error inserting MX details:', error.message);
        console.error('[insertMxDetailsToDb] Stack trace:', error.stack);

        return {
            wasSuccessful: false,
            errorMessage: error.message,
            data: null
        };
    }
};

/**
 * Helper function to determine message type from XML content
 * @param {string} xmlContent - Raw XML content
 * @returns {string|null} Message type (e.g., 'pacs.008', 'pacs.009', 'camt.053') or null
 */
export const detectMessageType = (xmlContent) => {
    if (!xmlContent) return null;

    // Look for message identifier in the XML
    if (xmlContent.includes('pacs.008')) return 'pacs.008';
    if (xmlContent.includes('pacs.009')) return 'pacs.009';
    if (xmlContent.includes('camt.053')) return 'camt.053';
    if (xmlContent.includes('pacs.002')) return 'pacs.002';
    if (xmlContent.includes('camt.056')) return 'camt.056';

    // Check for document root elements
    if (xmlContent.includes('FIToFICstmrCdtTrf')) return 'pacs.008';
    if (xmlContent.includes('FIToFICdtTrf')) return 'pacs.009';
    if (xmlContent.includes('BkToCstmrStmt')) return 'camt.053';

    return null;
};

/**
 * Build MX details object from parsed data and file information
 * @param {Object} parsedDetails - Parsed MX details from parseMxDetails function
 * @param {string} fileName - Name of the XML file
 * @param {string} filePath - Full path to the XML file
 * @param {string} rawXml - Complete XML content
 * @returns {Object} MX details object ready for database insertion
 */
export const buildMxDetailsForDb = (parsedDetails, fileName, filePath, rawXml) => {
    const messageType = detectMessageType(rawXml);

    return {
        fileName,
        filePath,
        messageType,
        messageId: parsedDetails?.messageId || null,
        instructionId: parsedDetails?.instructionId || null,
        endToEndId: parsedDetails?.endToEndId || null,
        transactionId: parsedDetails?.transactionId || null,
        amount: parsedDetails?.amount || null,
        currency: parsedDetails?.currency || null,
        debtorName: parsedDetails?.debtorName || null,
        debtorAccount: parsedDetails?.debtorAccount || null,
        debtorBic: null, // Can be extracted if needed
        creditorName: parsedDetails?.creditorName || null,
        creditorAccount: parsedDetails?.creditorAccount || null,
        creditorBic: null, // Can be extracted if needed
        bicSender: parsedDetails?.bicSender || null,
        bicReceiver: parsedDetails?.bicReceiver || null,
        purposeCode: parsedDetails?.purposeCode || null,
        transactionStatus: parsedDetails?.transactionStatus || null,
        settlementDate: parsedDetails?.settlementDate || null,
        rawXml
    };
};
