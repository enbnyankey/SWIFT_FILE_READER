import { pgConnectionConfig } from "../../utilities/pgConnectionConfig.js";

export const parseMt940ToDb = async (mt940Message) => {
    const parsedDataToBeConverted = {};
    try {
        // --- Start of existing parsing logic ---
        // Extract header blocks separately
        const headerBlock1Match = mt940Message.match(/\{1:(.*?)\}/);
        const headerBlock2Match = mt940Message.match(/\{2:(.*?)\}/);

        if (headerBlock1Match) {
            parsedDataToBeConverted.tagHeaderBlock1 = headerBlock1Match[1];
        }

        if (headerBlock2Match) {
            parsedDataToBeConverted.tagHeaderBlock2 = headerBlock2Match[1];
        }

        // Extract body block (block 4)
        const block4Match = mt940Message.match(/\{4:(.*?)\-}/s); // 's' flag for multiline match
        if (!block4Match) {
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
            } else if (field.tag === '21') {
                parsedDataToBeConverted.tag21 = field.value;
            } else if (field.tag === '25') {
                parsedDataToBeConverted.tag25 = field.value;
            } else if (field.tag === '28C') {
                parsedDataToBeConverted.tag28C = field.value;
            } else if (field.tag === '60F') {
                parsedDataToBeConverted.tag60F = field.value;
            } else if (field.tag === '60M') {
                parsedDataToBeConverted.tag60M = field.value;
            } else if (field.tag === '61') {
                if (!parsedDataToBeConverted.tag61) parsedDataToBeConverted.tag61 = [];
                parsedDataToBeConverted.tag61.push(field.value);
            } else if (field.tag === '62F') {
                parsedDataToBeConverted.tag62F = field.value;
            } else if (field.tag === '62M') {
                parsedDataToBeConverted.tag62M = field.value;
            } else if (field.tag === '64') {
                parsedDataToBeConverted.tag64 = field.value;
            } else if (field.tag === '65') {
                parsedDataToBeConverted.tag65 = field.value;
            } else if (field.tag === '86') {
                if (!parsedDataToBeConverted.tag86) parsedDataToBeConverted.tag86 = [];
                parsedDataToBeConverted.tag86.push(field.value);
            } else if (field.tag === '90D') {
                parsedDataToBeConverted.tag90D = field.value;
            } else if (field.tag === '90C') {
                parsedDataToBeConverted.tag90C = field.value;
            } else if (field.tag === '34F') {
                parsedDataToBeConverted.tag34F = field.value;
            } else if (field.tag === '13D') {
                parsedDataToBeConverted.tag13D = field.value;
            }
        });
        // --- End of existing parsing logic ---

        // --- Database Insertion Logic ---
        const insertQuery = `
            INSERT INTO TB_PARSE_MT940_TO_DB (
                tag_header_block1, tag_header_block2,
                tag20, tag21, tag25, tag28c,
                tag60f, tag60m, tag61_lines,
                tag62f, tag62m, tag64, tag65,
                tag86_lines, tag90d, tag90c,
                tag34f, tag13d,
                raw_mt940_message
            ) VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19
            ) RETURNING mt940_id;
        `;

        const values = [
            parsedDataToBeConverted.tagHeaderBlock1 || null,
            parsedDataToBeConverted.tagHeaderBlock2 || null,
            parsedDataToBeConverted.tag20 || null,
            parsedDataToBeConverted.tag21 || null,
            parsedDataToBeConverted.tag25 || null,
            parsedDataToBeConverted.tag28C || null,
            parsedDataToBeConverted.tag60F || null,
            parsedDataToBeConverted.tag60M || null,
            parsedDataToBeConverted.tag61 || null, // Pass array directly, or null
            parsedDataToBeConverted.tag62F || null,
            parsedDataToBeConverted.tag62M || null,
            parsedDataToBeConverted.tag64 || null,
            parsedDataToBeConverted.tag65 || null,
            parsedDataToBeConverted.tag86 || null, // Pass array directly, or null
            parsedDataToBeConverted.tag90D || null,
            parsedDataToBeConverted.tag90C || null,
            parsedDataToBeConverted.tag34F || null,
            parsedDataToBeConverted.tag13D || null,
            mt940Message // Store the raw original message
        ];

        const result = await pgConnectionConfig.query(insertQuery, values);

        if (result.rowCount > 0 && result.rows[0].mt940_id) {
            return {
                success: true,
                message: 'MT940 message parsed and stored successfully.',
                mt940Id: result.rows[0].mt940_id,
                parsedData: parsedDataToBeConverted
            };
        } else {
            throw new Error("Failed to insert MT940 message into database, no ID returned.");
        }

    } catch (error) {
        console.error(`Error in parseMt940ToDb: ${error.message}`, error.stack);
        return {
            success: false,
            error: `Failed to parse and store MT940 message: ${error.message}`,
            parsedData: Object.keys(parsedDataToBeConverted).length > 0 ? parsedDataToBeConverted : null
        };
    }
};
