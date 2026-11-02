import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bodyparser from 'body-parser';
import { pgConnectionConfig } from './utilities/pgConnectionConfig.js';
// import { emailTransporter } from './utilities/emailTransporter.js'; // Uncomment if used
import { runScheduledJobs } from './utilities/taskScheduler.js';
import { runStartupAutomationWithDelay } from './utilities/startupAutomation.js';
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
// import tbPrintPathsRoute from './routes/tb_printPathsRoute.js';
import { encrypt, decrypt } from './utilities/encryptionService.js';
import  mtFileTransferRoutes from './routes/mtFileTransferRoutes.js';
import mtFileWatcher from './services/mtFileWatcher.js';
import mtPrintDestinationWatcher from './services/mtPrintDestinationWatcher.js';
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

app.use(bodyparser.json());
app.use(bodyparser.urlencoded({ extended: true }));

const testPgConnection = async () => {
    try {
        const client = await pgConnectionConfig.connect();
        console.log('✅ Connected to database');
        client.release();
    } catch (error) {
        console.error('❌ Database connection failed:', error.message);
        console.error('🔎 Full error details:', error);
        process.exit(1);
    }
}

testPgConnection();

// emailTransporter.verify((error, success) => {
//     if (error) {
//         console.error('❌ Email transporter verification failed:', error.message);
//         console.error('🔎 Full error details:', error);
//         process.exit(1);
//     } else {
//         console.log('✅ Email transporter is ready to send messages');
//     }
//     if (success) {
//         console.log('✅ Email transporter verification successful');
//     } else {
//         console.error('❌ Email transporter verification failed');
//     }
// })

app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something broke!' });
});


// Routes
app.use('/', authRoute);
app.use('/batchSwiftMessagesConversion', authenticateToken, batchSwiftMessagesConversionRoute);
app.use('/sendEmailNotifications', authenticateToken, sendEmailNotificationsRoute);
app.use('/singleSwiftMessageConversion', authenticateToken, singleSwiftMessageConversionRoute);
app.use('/tbNotifications', authenticateToken, tbNotificationsRoute);
app.use('/tbScheduledPathAndTime', authenticateToken, tbScheduledPathAndTimeRoute);
app.use('/tbSwiftAuditLogs', authenticateToken, tbSwiftAuditLogsRoute);
app.use('/tbSwiftConversions', authenticateToken, tbSwiftConversionsroute);
app.use('/tbUserAuditLogs', authenticateToken, tbUserAuditLogRoute);
app.use('/tbUsers', authenticateToken, tbUsersRoute);
app.use('/tbFileTransferAndAuditLog', authenticateToken, tbFileTransferAndAuditLogRoute);
app.use('/printerFiles', authenticateToken, printerRoute);
app.use('/mx-reports', authenticateToken, mxReportsRoute);
app.use('/daily-transactions', authenticateToken, dailyTransactionsRoute);
app.use('/moved-files', authenticateToken, movedFilesRoute);
app.use('/tbPrinters', authenticateToken, tbPrintersRoute);
app.use('/tbPrintPaths', authenticateToken, tbPrintPathsRoute);
app.use('/system', authenticateToken, systemRoute);
app.use('/mtFileTransfer', authenticateToken, mtFileTransferRoutes);



const serverPort = Number(process.env.SERVER_PORT) || 5000;
const serverHost = process.env.SERVER_PUBLIC_HOST || 'localhost';
app.listen(serverPort, async () => {
    console.log(`✅ Server running on http://${serverHost}:${serverPort}`);

    // --- Initialize MT File Watcher ---
    // Set MT_WATCHER_ENABLED=false to skip (e.g. a local dev copy sharing the production DB)
    if ((process.env.MT_WATCHER_ENABLED || 'true').toLowerCase() !== 'false') {
        await mtFileWatcher.initialize();
    } else {
        console.log('[WATCHER] MT File Watcher disabled (MT_WATCHER_ENABLED=false)');
    }

    // --- Initialize MT Print Destination Watcher (Auto-Print) ---
    await mtPrintDestinationWatcher.initialize();

    // --- Start Scheduled Tasks Supervisor ---
    // runScheduledJobs();

    // --- Run Startup Automation (File Transfer, Conversion, Printing) ---
    // Only runs if AUTO_START_ENABLED=true in .env
    // If you want to trigger manually via button, keep AUTO_START_ENABLED=false
    await runStartupAutomationWithDelay(3000);

    console.log('\n💡 Manual Trigger Options:');
    console.log(`   API: POST http://${serverHost}:${serverPort}/batchSwiftMessagesConversion/triggerConversionAndPrint`);
    console.log('   Test Page: Open test-button.html in your browser\n');
});
