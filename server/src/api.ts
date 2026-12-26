import { randomUUID } from 'node:crypto';              // fabrique des numéros uniques
import { createServer } from 'node:http';              // le serveur web de base
import { Job, QueueEvents } from 'bullmq';             // lire une commande, écouter la file
import express from 'express';                         // l'outil pour créer des "guichets"
import { Server } from 'socket.io';                    // l'outil pour les WebSockets
import { connection, QUEUE_NAME, summaryQueue } from './queue.ts';

const app = express();                                 // notre application
app.use(express.json({ limit: '100kb' }));             // lit le JSON, refuse les textes énormes

const httpServer = createServer(app);                  // un seul serveur...
const io = new Server(httpServer);                     // ...partagé avec les WebSockets

// 1. Recevoir un texte
app.post('/api/summaries', async (req, res) => {       // le guichet de dépôt
  const text: unknown = req.body?.text;                // ne jamais faire confiance à l'entrée

  if (typeof text !== 'string' || text.trim().length < 20) { // vérification
    res.status(400).json({ error: 'Texte trop court (20 caractères minimum)' });
    return;                                            // on s'arrête là
  }

  const jobId = randomUUID();                          // numéro impossible à deviner
  await summaryQueue.add('summary', { text }, {        // on dépose la commande
    jobId,                                             // son numéro
    attempts: 3,                                       // 3 essais au total
    backoff: { type: 'exponential', delay: 5000 },     // pause de 5 s, puis 10 s
    removeOnComplete: { age: 3600 },                   // effacée après 1 h
    removeOnFail: { age: 86_400 },                     // les échecs après 24 h
  });

  res.status(202).json({ jobId });                     // 202 = "reçu, en cours"
});

// 2. Un navigateur s'abonne à SA commande
io.on('connection', (socket) => {                      // un navigateur vient d'appeler
  socket.on('subscribe', async (jobId: unknown) => {   // "prévenez-moi pour ce numéro"
    if (typeof jobId !== 'string') return;             // entrée invalide : on ignore
    await socket.join(jobId);                          // une "salle" par commande

    const job = await Job.fromId(summaryQueue, jobId); // peut-être déjà terminée ?
    if (!job) return;                                  // numéro inconnu
    const state = await job.getState();                // où en est-elle ?
    if (state === 'completed') socket.emit('done', { jobId, summary: job.returnvalue });
    if (state === 'failed') socket.emit('failed', { jobId });
  });
});

// 3. Écouter la file, puis prévenir le bon navigateur
const events = new QueueEvents(QUEUE_NAME, { connection }); // la "sonnette" de la file

events.on('completed', ({ jobId, returnvalue }) => {   // une commande est prête
  io.to(jobId).emit('done', { jobId, summary: returnvalue }); // message dans sa salle
});

events.on('failed', ({ jobId }) => {                   // tous les essais ont échoué
  io.to(jobId).emit('failed', { jobId });
});

httpServer.listen(3000, () => console.log('API sur http://localhost:3000')); // on ouvre