import './env.ts';   // doit passer avant les autres imports
import { Queue } from "bullmq";

export const connection = {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: 6379,
}

export const QUEUE_NAME = 'summaries'
export const summaryQueue = new Queue(QUEUE_NAME, {connection})