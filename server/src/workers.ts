import { Worker } from 'bullmq';                       // l'outil "travailleur"
import { connection, QUEUE_NAME } from './queue.ts';   // même Redis, même file
import { summarize } from './summarize.ts';            // l'appel à l'IA

const worker = new Worker(
  QUEUE_NAME,                                          // la file à surveiller
  async (job) => summarize(job.data.text),             // ce qu'on fait de chaque commande
  {
    connection,                                        // où est Redis
    concurrency: 1,                                    // un document à la fois
    limiter: { max: 5, duration: 60_000 },             // 5 départs max par 60 000 ms
  },
);

worker.on('completed', (job) => console.log(`Job ${job.id} terminé`));               // succès
worker.on('failed', (job, err) => console.error(`Job ${job?.id} : ${err.message}`)); // échec
console.log('Worker prêt');                                                          // le travailleur attend