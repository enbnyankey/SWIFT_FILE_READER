import express from 'express';
import { eventsAfter, latestEventId, subscribe } from '../utilities/liveEvents.js';

const eventsRoute = express.Router();
const SERVER_STARTED_AT = new Date().toISOString();

// GET /events/stream  - Server-Sent Events with file-processing results.
//   ?after=<id>  replay events newer than <id> (used when the browser reconnects)
eventsRoute.get('/stream', (req, res) => {
    res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
    });
    res.flushHeaders?.();

    const send = (event) => res.write(`id: ${event.id}\nevent: file\ndata: ${JSON.stringify(event)}\n\n`);
    res.write(`retry: 5000\nevent: hello\ndata: ${JSON.stringify({ latest: latestEventId(), serverStartedAt: SERVER_STARTED_AT })}\n\n`);

    const after = Number.parseInt(req.query.after, 10);
    if (Number.isInteger(after) && after >= 0) eventsAfter(after).forEach(send);

    const unsubscribe = subscribe(send);
    const heartbeat = setInterval(() => res.write(`: ping ${Date.now()}\n\n`), 20000);
    req.on('close', () => {
        clearInterval(heartbeat);
        unsubscribe();
    });
});

export default eventsRoute;
