import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bodyparser from 'body-parser';
import { pgConnectionConfig } from './utilities/pgConnectionConfig.js';
// import { emailTransporter } from './utilities/emailTransporter.js'; // Uncomment if used
import { runScheduledJobs } from './utilities/taskScheduler.js';
import { startMxProcessing, stopMxProcessing } from './utilities/startupAutomation.js';
import batchSwiftMessagesConversionRoute from './routes/batchSwiftMessagesConversionRoute.js';
import sendEmailNotificationsRoute from './routes/sendEmailNotificationsRoute.js';
import singleSwiftMessageConversionRoute from './routes/singleSwiftMessageConversionRoute.js';
import tbNotificationsRoute from './routes/tbNotificationsRoute.js';
import tbScheduledPathAndTimeRoute from './routes/tbScheduledPathAndTimeRoute.js';
import tbSwiftAuditLogsRoute from './routes/tbSwiftAuditLogsRoute.js';
import tbSwiftConversionsroute from './routes/tbSwiftConversionsRoute.js';
import tbUserAuditLogRoute from './routes/tbUserAuditLogsRoute.js';
import tbUsersRoute from './routes/tbUsersRoute.js';
import tbFileTransferAndAuditLogRoute from './routes/tbFileTransferAndAuditLogRoute.js';
import printerRoute from './routes/printerRoute.js';
import mxReportsRoute from './routes/mxReportsRoute.js';
import dailyTransactionsRoute from './routes/dailyTransactionsRoute.js';
import movedFilesRoute from './routes/movedFilesRoute.js';
import tbPrintersRoute from './routes/tbPrintersRoute.js';
import tbPrintPathsRoute from './routes/tbPrintPathsRoute.js';
import systemRoute from './routes/systemRoute.js';
import authRoute from './routes/authRoute.js';
import authenticateToken from './middleware/auth.middleware.js';
import requireAdmin, { adminForChanges } from './middleware/requireAdmin.js';
// import tbPrintPathsRoute from './routes/tb_printPathsRoute.js';
import { encrypt, decrypt } from './utilities/encryptionService.js';
import  mtFileTransferRoutes from './routes/mtFileTransferRoutes.js';
import mtFileWatcher from './services/mtFileWatcher.js';
import mtPrintDestinationWatcher from './services/mtPrintDestinationWatcher.js';
import reportsRoute from './routes/reportsRoute.js';
import enquiryRoute from './routes/enquiryRoute.js';
import eventsRoute from './routes/eventsRoute.js';
// 
const app = express();
dotenv.config();

const allowedOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean): "";
    // : [''];
app.use(cors({
    origin: (origin, callback) => {
        // Allow requests without an Origin header (e.g., curl, server-to-server).
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
            return;
        }

        callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
}));

app.use(bodyparser.json({ limit: '15mb' })); // room for table-to-PDF exports
app.use(bodyparser.urlencoded({ extended: true }));

// Waits for the database, retrying instead of exiting: the server runs under
// nodemon, which does not restart a crashed app, so exiting stopped all processing.
const waitForDatabase = async (retryDelayMs = 10000) => {
    for (let attempt = 1; ; attempt++) {
        try {
            const client = await pgConnectionConfig.connect();
            client.release();
            console.log('✅ Connected to database');
            return;
        } catch (error) {
            console.error(`❌ Database connection failed (attempt ${attempt}): ${error.message}. Retrying in ${retryDelayMs / 1000}s...`);
            await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
        }
    }
};


// Routes
app.use('/', authRoute);
app.use('/batchSwiftMessagesConversion', authenticateToken, batchSwiftMessagesConversionRoute);
app.use('/sendEmailNotifications', authenticateToken, sendEmailNotificationsRoute);
app.use('/singleSwiftMessageConversion', authenticateToken, singleSwiftMessageConversionRoute);
app.use('/tbNotifications', authenticateToken, tbNotificationsRoute);
app.use('/tbScheduledPathAndTime', authenticateToken, adminForChanges, tbScheduledPathAndTimeRoute);
app.use('/tbSwiftAuditLogs', authenticateToken, tbSwiftAuditLogsRoute);
app.use('/tbSwiftConversions', authenticateToken, tbSwiftConversionsroute);
app.use('/tbUserAuditLogs', authenticateToken, tbUserAuditLogRoute);
app.use('/tbUsers', authenticateToken, requireAdmin, tbUsersRoute); // user management: admins only
app.use('/tbFileTransferAndAuditLog', authenticateToken, tbFileTransferAndAuditLogRoute);
app.use('/printerFiles', authenticateToken, printerRoute);
app.use('/mx-reports', authenticateToken, mxReportsRoute);
app.use('/daily-transactions', authenticateToken, dailyTransactionsRoute);
app.use('/moved-files', authenticateToken, movedFilesRoute);
app.use('/tbPrinters', authenticateToken, adminForChanges, tbPrintersRoute); // Setup: changing printers is admin-only
app.use('/tbPrintPaths', authenticateToken, adminForChanges, tbPrintPathsRoute); // Setup: changing MX folders is admin-only
app.use('/system', authenticateToken, systemRoute);
// Setup: changing MT folders is admin-only (the rest of /mtFileTransfer stays open to signed-in users)
app.use(['/mtFileTransfer/createFolderPaths', '/mtFileTransfer/updateFolderPaths'], authenticateToken, requireAdmin);
app.use('/mtFileTransfer', authenticateToken, mtFileTransferRoutes);
app.use('/reports', authenticateToken, reportsRoute);
app.use('/enquiry', authenticateToken, enquiryRoute);
app.use('/events', authenticateToken, eventsRoute);


// Unknown routes get a JSON 404 instead of Express's HTML page.
app.use((req, res) => {
    res.status(404).json({ errorMessage: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Central error handler — must be registered after the routes to catch their errors.
app.use((err, req, res, next) => {
    console.error(`[HTTP] ${req.method} ${req.originalUrl} failed:`, err.message);
    if (res.headersSent) return next(err);
    const status = err.status || (String(err.message || '').startsWith('CORS blocked') ? 403 : 500);
    res.status(status).json({ errorMessage: err.message || 'Internal server error' });
});

// Keep the service alive if a background task throws: a crash under nodemon
// stops all file processing until someone restarts the server by hand.
process.on('unhandledRejection', (reason) => {
    console.error('[PROCESS] Unhandled promise rejection:', reason instanceof Error ? reason.stack : reason);
});
process.on('uncaughtException', (error) => {
    console.error('[PROCESS] Uncaught exception:', error.stack || error.message);
});

const serverPort = Number(process.env.SERVER_PORT) || 5000;
const serverHost = process.env.SERVER_PUBLIC_HOST || '10.203.14.36';

const startBackgroundJobs = async () => {
    await waitForDatabase();

    // --- MT File Watcher ---
    // Set MT_WATCHER_ENABLED=false to skip (e.g. a local dev copy sharing the production DB)
    if ((process.env.MT_WATCHER_ENABLED || 'true').toLowerCase() !== 'false') {
        await mtFileWatcher.initialize();
    } else {
        console.log('[WATCHER] MT File Watcher disabled (MT_WATCHER_ENABLED=false)');
    }

    // --- MT Print Destination Watcher (Auto-Print) ---
    await mtPrintDestinationWatcher.initialize();

    // --- Scheduled Tasks Supervisor (still disabled, as before) ---
    // runScheduledJobs();

    // --- MX processing: runs at startup, then keeps polling for new files ---
    // Controlled by AUTO_START_ENABLED=true; interval via MX_POLL_INTERVAL_SECONDS (default 60).
    await startMxProcessing(3000);
};

app.listen(serverPort, () => {
    console.log(`✅ Server running on http://${serverHost}:${serverPort}`);
    console.log(`   Manual MX trigger: POST http://${serverHost}:${serverPort}/batchSwiftMessagesConversion/triggerConversionAndPrint`);
    startBackgroundJobs().catch((error) => {
        console.error('[STARTUP] Background jobs failed to start:', error.stack || error.message);
    });
});

// Clean shutdown: stop watchers and close DB connections.
const shutdown = async (signal) => {
    console.log(`\n[PROCESS] ${signal} received, shutting down...`);
    try {
        stopMxProcessing();
        mtFileWatcher.stop();
        if (typeof mtPrintDestinationWatcher.stop === 'function') mtPrintDestinationWatcher.stop();
        await pgConnectionConfig.end();
    } catch (error) {
        console.error('[PROCESS] Error during shutdown:', error.message);
    }
    process.exit(0);
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
