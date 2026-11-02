import cron from 'node-cron';
import { CronExpressionParser } from 'cron-parser';
import { getActiveScheduledTasks } from '../controllers/tbScheduledPathAndTimeController.js';
import { processConversionTask } from '../services/scheduledTaskProcessors/conversionProcessor.js';
import { processFileTransferTask } from '../services/scheduledTaskProcessors/fileTransferProcessor.js';
import { processParseToDbTask } from '../services/scheduledTaskProcessors/dbParsingProcessor.js';
import { pgConnectionConfig } from './pgConnectionConfig.js'; // For updating last_run_timestamp

const lastRunTimestamps = new Map(); // In-memory store: key = schedule_id, value = timestamp

function parseIntervalToMilliseconds(intervalStr) {
    if (typeof intervalStr !== 'string') return null;
    const match = intervalStr.match(/^(\d+)([smh])$/);
    if (!match) {
        console.warn(`[TaskScheduler] Invalid interval format: ${intervalStr}. Expected "15m", "1h", "30s".`);
        return null;
    }
    const value = parseInt(match[1]);
    const unit = match[2];
    switch (unit) {
        case 's': return value * 1000;
        case 'm': return value * 60 * 1000;
        case 'h': return value * 60 * 60 * 1000;
        default: return null;
    }
}

function isWithinOperationalWindow(currentTime, startCronStr, endCronStr) {
    try {
        const nowMillis = currentTime.getTime();
        const todayAtMidnight = new Date(currentTime);
        todayAtMidnight.setUTCHours(0, 0, 0, 0);

        const startInterval = CronExpressionParser.parse(startCronStr, { currentDate: todayAtMidnight, tz: 'UTC' });
        const nextStartTimeToday = startInterval.next().toDate();
        if (nextStartTimeToday.getUTCFullYear() !== currentTime.getUTCFullYear() ||
            nextStartTimeToday.getUTCMonth() !== currentTime.getUTCMonth() ||
            nextStartTimeToday.getUTCDate() !== currentTime.getUTCDate()) {
            return false; // No scheduled start for today
        }

        const endInterval = CronExpressionParser.parse(endCronStr, { currentDate: todayAtMidnight, tz: 'UTC' });
        const nextEndTimeToday = endInterval.next().toDate();
        if (nextEndTimeToday.getUTCFullYear() !== currentTime.getUTCFullYear() ||
            nextEndTimeToday.getUTCMonth() !== currentTime.getUTCMonth() ||
            nextEndTimeToday.getUTCDate() !== currentTime.getUTCDate()) {
            return false; // No scheduled end for today
        }

        if (nextStartTimeToday.getTime() >= nextEndTimeToday.getTime()) {
            console.warn(`[TaskScheduler] Window issue: Start (${nextStartTimeToday.toISOString()}) not before end (${nextEndTimeToday.toISOString()}).`);
            return false;
        }
        return nowMillis >= nextStartTimeToday.getTime() && nowMillis < nextEndTimeToday.getTime();
    } catch (e) {
        console.error(`[TaskScheduler] Error parsing cron for window check: ${e.message}`);
        return false;
    }
}

export const runScheduledJobs = async () => {
    const supervisorCron = '* * * * *'; // Runs every minute
    cron.schedule(supervisorCron, async () => {
        const now = new Date();
        console.log(`[TaskScheduler Supervisor - ${now.toISOString()}] Tick.`);

        let activeTasks;
        try {
            activeTasks = await getActiveScheduledTasks();
        } catch (fetchError) {
            console.error(`[TaskScheduler Supervisor] Error fetching tasks: ${fetchError.message}.`);
            return;
        }

        if (!activeTasks || activeTasks.length === 0) return;

        for (const taskConfig of activeTasks) {
            const { schedule_id, service_type, time_to_start, time_to_end, time_interval, config_name } = taskConfig;
            const parsedIntervalMs = parseIntervalToMilliseconds(time_interval);

            if (!parsedIntervalMs || !isWithinOperationalWindow(now, time_to_start, time_to_end)) {
                continue;
            }

            const lastRun = lastRunTimestamps.get(schedule_id) || taskConfig.last_successful_run_timestamp?.getTime() || 0;
            if (now.getTime() >= lastRun + parsedIntervalMs) {
                console.log(`[TaskScheduler] Triggering Task ID ${schedule_id} ('${config_name}', Type: ${service_type})`);
                try {
                    switch (service_type) {
                        case 'CONVERSION':    await processConversionTask(taskConfig); break;
                        case 'FILE_TRANSFER': await processFileTransferTask(taskConfig); break;
                        case 'PARSE_TO_DB':   await processParseToDbTask(taskConfig); break;
                        default: console.warn(`[TaskScheduler] Unknown service_type "${service_type}" for task ID ${schedule_id}.`);
                    }
                    lastRunTimestamps.set(schedule_id, now.getTime());
                    // Persist last run time to DB
                    await pgConnectionConfig.query('UPDATE TB_SCHEDULED_PATH_AND_TIME SET last_successful_run_timestamp = $1 WHERE schedule_id = $2', [now, schedule_id]);
                } catch (taskError) {
                    console.error(`[TaskScheduler] Error in Task ID ${schedule_id} ('${config_name}'): ${taskError.message}`, taskError);
                }
            }
        }
    });
    console.log(`[TaskScheduler] Supervisor started. Will check tasks every minute.`);
};