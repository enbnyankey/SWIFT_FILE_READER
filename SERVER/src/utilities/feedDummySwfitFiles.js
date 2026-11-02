import fs from 'fs/promises';
import path from 'path';

export const feedDummySwiftFiles = async () => {
    try {
        console.log('start feeding dummy files')
        const copyDummyFilesFrom = 'C:/Users/USGL/Desktop/feedDummySwiftFiles';
        const moveDummyFilesTo = 'C:/Users/USGL/Desktop/dummySourcePath';

        console.log(`[${new Date().toISOString()}] Starting file copy process...`);

        // Check if source directory exists and is readable
        try {
            await fs.access(copyDummyFilesFrom, fs.constants.R_OK);
        } catch (err) {
            console.error(`[${new Date().toISOString()}] Error: Source directory "${copyDummyFilesFrom}" does not exist or is not readable.`);
            return; // Stop execution if source is inaccessible
        }

        // Read all files from the source directory
        const files = await fs.readdir(copyDummyFilesFrom);

        // Ensure the destination directory exists
        await fs.mkdir(moveDummyFilesTo, { recursive: true });

        // Copy each file to the destination directory
        for (const file of files) { // Use for...of with async/await
            const sourcePath = path.join(copyDummyFilesFrom, file);
            const destinationPath = path.join(moveDummyFilesTo, file);

            // Check if the file already exists using fs.access (better for async)
            try {
                await fs.access(destinationPath, fs.constants.F_OK); // Check if file exists
                console.log(`[${new Date().toISOString()}] Skipped (already exists): ${file}`);
            } catch (err) {
                // If fs.access throws, the file doesn't exist, so copy it
                await fs.copyFile(sourcePath, destinationPath);
                console.log(`[${new Date().toISOString()}] Copied: ${file}`);
            }
        }

        console.log(`[${new Date().toISOString()}] All files processed successfully!`);
    } catch (error) {
        console.error(`[${new Date().toISOString()}] Error copying files:`, error);
    }
};
