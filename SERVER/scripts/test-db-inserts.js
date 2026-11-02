import dotenv from 'dotenv';
dotenv.config();
import { insertFileReferenceIntoDb, insertFileBackupIntoDb } from '../src/utilities/insertConversionsAndLogsToDb.js';

const hasDbConfig = process.env.DB_NAME && process.env.DB_HOST && process.env.DB_USER;

(async () => {
  if (!hasDbConfig) {
    console.log('No DB configuration found in environment. To actually run this test set DB_USER, DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT.');
    console.log('Dry-run: would call insertFileReferenceIntoDb({ fileName: "sample.xml", transferReference: "REF123" })');
    console.log('Dry-run: would call insertFileBackupIntoDb({ fileName: "sample.xml", backupPath: "/tmp/sample.xml.bak", fileSize: 12345 })');
    process.exit(0);
  }

  try {
    console.log('Running DB insert tests...');
    const refRes = await insertFileReferenceIntoDb({ fileName: 'sample.xml', transferReference: 'REF123', mxId: null });
    console.log('Reference insert result:', refRes);

    const backupRes = await insertFileBackupIntoDb({ fileName: 'sample.xml', originalPath: '/source/sample.xml', backupPath: '/backup/sample.xml', fileSize: 12345 });
    console.log('Backup insert result:', backupRes);
  } catch (err) {
    console.error('Error running DB insert tests:', err);
  } finally {
    process.exit(0);
  }
})();