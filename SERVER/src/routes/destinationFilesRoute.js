import express from 'express';
import {
    listDestinationFiles,
    getFileContent,
    printDestinationFile,
    downloadDestinationFile,
    deleteDestinationFile
} from '../controllers/destinationFilesController.js';

const router = express.Router();

// GET /api/destination-files - List all files in destination folder
router.get('/', listDestinationFiles);

// GET /api/destination-files/:fileName/content - Get file content for preview
router.get('/:fileName/content', getFileContent);

// GET /api/destination-files/:fileName/download - Download a file
router.get('/:fileName/download', downloadDestinationFile);

// POST /api/destination-files/print - Print a file
router.post('/print', printDestinationFile);

// DELETE /api/destination-files/:fileName - Delete a file
router.delete('/:fileName', deleteDestinationFile);

export default router;
