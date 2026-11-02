import 'dotenv/config';
import fs from 'fs/promises';
import path from 'path';
import { parseMxDetails } from '../services/conversions/mt103ToMxConverter.js';

async function processFile(filePath) {
  console.log('\n=== Reading MX file:', filePath, '===');
  const xml = await fs.readFile(filePath, 'utf8');
  const details = await parseMxDetails(xml);
  console.log('\n---- Parsed Details ----');
  console.log(JSON.stringify(details, null, 2));

  if (details && details.rawParsed) {
    console.log('\n---- rawParsed top-level keys ----');
    console.log(Object.keys(details.rawParsed));
  }
}

async function main() {
  const fileArg = process.argv[2];

  // If specific file provided via command line, process only that file
  if (fileArg) {
    const filePath = path.resolve(fileArg);
    await processFile(filePath);
    return;
  }

  // Otherwise, process all XML files in the source folder
  const sourceFolder = process.env.AUTO_START_SOURCE_PATH || process.cwd();
  console.log('Scanning source folder for XML files:', sourceFolder);

  const files = await fs.readdir(sourceFolder);
  const xmlFiles = files.filter(file => file.toLowerCase().endsWith('.xml'));

  if (xmlFiles.length === 0) {
    console.log('No XML files found in source folder.');
    return;
  }

  console.log(`Found ${xmlFiles.length} XML file(s):`, xmlFiles);

  // Process each XML file
  for (const xmlFile of xmlFiles) {
    const filePath = path.join(sourceFolder, xmlFile);
    try {
      await processFile(filePath);
    } catch (err) {
      console.error(`Failed to process ${xmlFile}:`, err?.message || err);
      // Continue with next file instead of stopping
    }
  }

  console.log('\n=== All files processed ===');
}

main().catch(err => {
  console.error('Error running parser:', err?.message || err);
  process.exit(1);
});
