import fs from 'fs/promises';
import path from 'path';
import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';

async function createMxDetailsTable() {
    console.log('Creating TB_MX_DETAILS table...');

    try {
        // Read the SQL file
        const sqlFilePath = path.join(process.cwd(), 'database', 'create_mx_details_table.sql');
        const sqlScript = await fs.readFile(sqlFilePath, 'utf8');

        console.log('Executing SQL script...');

        // Execute the SQL script
        await pgConnectionConfig.query(sqlScript);

        console.log('✅ TB_MX_DETAILS table created successfully!');
        console.log('✅ Indexes created successfully!');
        console.log('✅ Triggers created successfully!');

        // Verify table creation
        const verifyQuery = `
            SELECT column_name, data_type, is_nullable
            FROM information_schema.columns
            WHERE table_name = 'tb_mx_details'
            ORDER BY ordinal_position;
        `;

        const result = await pgConnectionConfig.query(verifyQuery);

        if (result.rows.length > 0) {
            console.log('\n📋 Table structure:');
            console.log('Column Name'.padEnd(30) + 'Data Type'.padEnd(20) + 'Nullable');
            console.log('-'.repeat(70));
            result.rows.forEach(row => {
                console.log(
                    row.column_name.padEnd(30) +
                    row.data_type.padEnd(20) +
                    row.is_nullable
                );
            });
        }

        process.exit(0);

    } catch (error) {
        console.error('❌ Error creating TB_MX_DETAILS table:', error.message);
        console.error('Stack trace:', error.stack);
        process.exit(1);
    }
}

createMxDetailsTable();
