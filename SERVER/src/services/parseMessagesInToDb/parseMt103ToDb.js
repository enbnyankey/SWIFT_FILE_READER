import { pgConnectionConfig } from "../../utilities/pgConnectionConfig.js";

export const parseMt103ToDb = async (mt103Message) => {
    const parsedDataToBeConverted = {};
    try {
        // --- Start of existing parsing logic ---
        // Extract header blocks separately
        const headerBlock1Match = mt103Message.match(/\{1:(.*?)\}/);
        const headerBlock2Match = mt103Message.match(/\{2:(.*?)\}/);

        if (headerBlock1Match) {
            parsedDataToBeConverted.tagHeaderBlock1 = headerBlock1Match[1];
        }

        if (headerBlock2Match) {
            parsedDataToBeConverted.tagHeaderBlock2 = headerBlock2Match[1];
        }

        // Extract body block (block 4)
        const block4Match = mt103Message.match(/\{4:(.*?)\-}/s); // 's' flag for multiline match
        if (!block4Match) {
            // This error will be caught by the main try-catch
            throw new Error("Block 4 not found in message");
        }

        const block4 = block4Match[1];
        const fieldRegex = /:(\d{2}[A-Z]?):([\s\S]*?)(?=\n:\d{2}[A-Z]?:|\n?$)/g;
        const messageFields = [];

        let match;
        while ((match = fieldRegex.exec(block4)) !== null) {
            messageFields.push({
                tag: match[1],
                value: match[2].trim()
            });
        }

        // Map the fields of interest
        messageFields.forEach(field => {
            if (field.tag === '20') {
                parsedDataToBeConverted.tag20 = field.value;
            } else if (field.tag === '23B') {
                parsedDataToBeConverted.tag23B = field.value;
            } else if (field.tag === '32A') {
                parsedDataToBeConverted.tag32A = field.value;
            } else if (field.tag === '33B') {
                parsedDataToBeConverted.tag33B = field.value;
            } else if (['50A', '50F', '50K'].includes(field.tag)) {
                parsedDataToBeConverted[`tag${field.tag}`] = field.value;
            } else if (['52A', '52D'].includes(field.tag)) {
                parsedDataToBeConverted[`tag${field.tag}`] = field.value;
            } else if (['53A', '53B', '53D'].includes(field.tag)) {
                parsedDataToBeConverted[`tag${field.tag}`] = field.value;
            } else if (['54A', '54B', '54D'].includes(field.tag)) {
                parsedDataToBeConverted[`tag${field.tag}`] = field.value;
            } else if (['55A', '55B', '55D'].includes(field.tag)) {
                parsedDataToBeConverted[`tag${field.tag}`] = field.value;
            } else if (['56A', '56C', '56D'].includes(field.tag)) {
                parsedDataToBeConverted[`tag${field.tag}`] = field.value;
            } else if (['57A', '57B', '57D'].includes(field.tag)) {
                parsedDataToBeConverted[`tag${field.tag}`] = field.value;
            } else if (field.tag === '59' || field.tag === '59A') {
                parsedDataToBeConverted[`tag${field.tag}`] = field.value;
            } else if (field.tag === '70') {
                parsedDataToBeConverted.tag70 = field.value;
            } else if (field.tag === '71A') {
                parsedDataToBeConverted.tag71A = field.value;
            } else if (field.tag === '71F') {
                parsedDataToBeConverted.tag71F = field.value;
            } else if (field.tag === '71G') {
                parsedDataToBeConverted.tag71G = field.value;
            } else if (field.tag === '72') {
                parsedDataToBeConverted.tag72 = field.value;
            } else if (field.tag === '77B') {
                parsedDataToBeConverted.tag77B = field.value;
            }
        });
        // --- End of existing parsing logic ---

        // --- Database Insertion Logic ---
        const insertQuery = `
            INSERT INTO TB_PARSE_MT103_TO_DB (
                tag_header_block1, tag_header_block2,
                tag20, tag23b, tag32a, tag33b,
                tag50a, tag50f, tag50k,
                tag52a, tag52d,
                tag53a, tag53b, tag53d,
                tag54a, tag54b, tag54d,
                tag55a, tag55b, tag55d,
                tag56a, tag56c, tag56d,
                tag57a, tag57b, tag57d,
                tag59, tag59a,
                tag70, tag71a, tag71f, tag71g, tag72, tag77b,
                raw_mt103_message
            ) VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
                $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
                $31, $32, $33, $34, $35
            ) RETURNING mt103_id;
        `;

        const values = [
            parsedDataToBeConverted.tagHeaderBlock1 || null,
            parsedDataToBeConverted.tagHeaderBlock2 || null,
            parsedDataToBeConverted.tag20 || null,
            parsedDataToBeConverted.tag23B || null,
            parsedDataToBeConverted.tag32A || null,
            parsedDataToBeConverted.tag33B || null,
            parsedDataToBeConverted.tag50A || null,
            parsedDataToBeConverted.tag50F || null,
            parsedDataToBeConverted.tag50K || null,
            parsedDataToBeConverted.tag52A || null,
            parsedDataToBeConverted.tag52D || null,
            parsedDataToBeConverted.tag53A || null,
            parsedDataToBeConverted.tag53B || null,
            parsedDataToBeConverted.tag53D || null,
            parsedDataToBeConverted.tag54A || null,
            parsedDataToBeConverted.tag54B || null,
            parsedDataToBeConverted.tag54D || null,
            parsedDataToBeConverted.tag55A || null,
            parsedDataToBeConverted.tag55B || null,
            parsedDataToBeConverted.tag55D || null,
            parsedDataToBeConverted.tag56A || null,
            parsedDataToBeConverted.tag56C || null,
            parsedDataToBeConverted.tag56D || null,
            parsedDataToBeConverted.tag57A || null,
            parsedDataToBeConverted.tag57B || null,
            parsedDataToBeConverted.tag57D || null,
            parsedDataToBeConverted.tag59 || null,
            parsedDataToBeConverted.tag59A || null,
            parsedDataToBeConverted.tag70 || null,
            parsedDataToBeConverted.tag71A || null,
            parsedDataToBeConverted.tag71F || null,
            parsedDataToBeConverted.tag71G || null,
            parsedDataToBeConverted.tag72 || null,
            parsedDataToBeConverted.tag77B || null,
            mt103Message // Store the raw original message
        ];

        const result = await pgConnectionConfig.query(insertQuery, values);

        if (result.rowCount > 0 && result.rows[0].mt103_id) {
            return {
                success: true,
                message: 'MT103 message parsed and stored successfully.',
                mt103Id: result.rows[0].mt103_id,
                parsedData: parsedDataToBeConverted
            };
        } else {
            // This case should ideally not be reached if RETURNING mt103_id is used and insert is successful
            throw new Error("Failed to insert MT103 message into database, no ID returned.");
        }

    } catch (error) {
        console.error(`Error in parseMt103ToDb: ${error.message}`, error.stack);
        // Return parsedData even on DB error for potential diagnostics
        return {
            success: false,
            error: `Failed to parse and store MT103 message: ${error.message}`,
            parsedData: Object.keys(parsedDataToBeConverted).length > 0 ? parsedDataToBeConverted : null
        };
    }
};
