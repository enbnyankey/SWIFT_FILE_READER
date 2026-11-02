import { pgConnectionConfig } from "../../utilities/pgConnectionConfig.js";

export const parseMt202ToDb = async (mt202Message) => {
    const parsedDataToBeConverted = {};
    try {
        // Extract header blocks separately
        const headerBlock1Match = mt202Message.match(/\{1:(.*?)\}/);
        const headerBlock2Match = mt202Message.match(/\{2:(.*?)\}/);

        if (headerBlock1Match) {
            parsedDataToBeConverted.tagHeaderBlock1 = headerBlock1Match[1];
        }

        if (headerBlock2Match) {
            parsedDataToBeConverted.tagHeaderBlock2 = headerBlock2Match[1];
        }

        // Extract body block (block 4)
        const block4Match = mt202Message.match(/\{4:(.*?)\-}/s); // 's' flag for multiline match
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
            } else if (field.tag === '32A') {
                parsedDataToBeConverted.tag32A = field.value;
            } else if (field.tag === '52A') {
                parsedDataToBeConverted.tag52A = field.value;
            } else if (field.tag === '52D') {
                parsedDataToBeConverted.tag52D = field.value;
            } else if (field.tag === '53A') {
                parsedDataToBeConverted.tag53A = field.value;
            } else if (field.tag === '53B') {
                parsedDataToBeConverted.tag53B = field.value;
            } else if (field.tag === '53D') {
                parsedDataToBeConverted.tag53D = field.value;
            } else if (field.tag === '54A') {
                parsedDataToBeConverted.tag54A = field.value;
            } else if (field.tag === '54B') {
                parsedDataToBeConverted.tag54B = field.value;
            } else if (field.tag === '54D') {
                parsedDataToBeConverted.tag54D = field.value;
            } else if (field.tag === '56A') {
                parsedDataToBeConverted.tag56A = field.value;
            } else if (field.tag === '56C') {
                parsedDataToBeConverted.tag56C = field.value;
            } else if (field.tag === '56D') {
                parsedDataToBeConverted.tag56D = field.value;
            } else if (field.tag === '57A') {
                parsedDataToBeConverted.tag57A = field.value;
            } else if (field.tag === '57B') {
                parsedDataToBeConverted.tag57B = field.value;
            } else if (field.tag === '57D') {
                parsedDataToBeConverted.tag57D = field.value;
            } else if (field.tag === '58A') {
                parsedDataToBeConverted.tag58A = field.value;
            } else if (field.tag === '58D') {
                parsedDataToBeConverted.tag58D = field.value;
            } else if (field.tag === '72') {
                parsedDataToBeConverted.tag72 = field.value;
            }
        });

        // --- Database Insertion Logic ---
        const insertQuery = `
            INSERT INTO TB_PARSE_MT202_TO_DB (
                tag_header_block1, tag_header_block2,
                tag20, tag21, tag32a,
                tag52a, tag52d,
                tag53a, tag53b, tag53d,
                tag54a, tag54b, tag54d,
                tag56a, tag56c, tag56d,
                tag57a, tag57b, tag57d,
                tag58a, tag58d,
                tag72,
                raw_mt202_message
            ) VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
                $16, $17, $18, $19, $20, $21, $22, $23
            ) RETURNING mt202_id;
        `;

        const values = [
            parsedDataToBeConverted.tagHeaderBlock1 || null,
            parsedDataToBeConverted.tagHeaderBlock2 || null,
            parsedDataToBeConverted.tag20 || null,
            parsedDataToBeConverted.tag21 || null,
            parsedDataToBeConverted.tag32A || null,
            parsedDataToBeConverted.tag52A || null,
            parsedDataToBeConverted.tag52D || null,
            parsedDataToBeConverted.tag53A || null,
            parsedDataToBeConverted.tag53B || null,
            parsedDataToBeConverted.tag53D || null,
            parsedDataToBeConverted.tag54A || null,
            parsedDataToBeConverted.tag54B || null,
            parsedDataToBeConverted.tag54D || null,
            parsedDataToBeConverted.tag56A || null,
            parsedDataToBeConverted.tag56C || null,
            parsedDataToBeConverted.tag56D || null,
            parsedDataToBeConverted.tag57A || null,
            parsedDataToBeConverted.tag57B || null,
            parsedDataToBeConverted.tag57D || null,
            parsedDataToBeConverted.tag58A || null,
            parsedDataToBeConverted.tag58D || null,
            parsedDataToBeConverted.tag72 || null,
            mt202Message // Store the raw original message
        ];

        const result = await pgConnectionConfig.query(insertQuery, values);

        if (result.rowCount > 0 && result.rows[0].mt202_id) {
            return {
                success: true,
                message: 'MT202 message parsed and stored successfully.',
                mt202Id: result.rows[0].mt202_id,
                parsedData: parsedDataToBeConverted
            };
        } else {
            throw new Error("Failed to insert MT202 message into database, no ID returned.");
        }

    } catch (error) {
        console.error(`Error in parseMt202ToDb: ${error.message}`, error.stack);
        return {
            success: false,
            error: `Failed to parse and store MT202 message: ${error.message}`,
            parsedData: Object.keys(parsedDataToBeConverted).length > 0 ? parsedDataToBeConverted : null
        };
    }
};
