import './App.css';   // charge les styles
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { io } from 'socket.io-client';                 // côté navigateur des WebSockets

const socket = io();                                   // on "décroche le téléphone"

export function App() {
  const [text, setText] = useState('');                // le texte saisi
  const [status, setStatus] = useState('');            // le message affiché
  const currentJob = useRef('');                       // le numéro attendu (mémoire discrète)

  useEffect(() => {                                    // à l'affichage : on écoute
    socket.on('done', (msg: { jobId: string; summary: string }) => {
      if (msg.jobId === currentJob.current) setStatus(msg.summary); // c'est la mienne
    });
    socket.on('failed', (msg: { jobId: string }) => {
      if (msg.jobId === currentJob.current) setStatus('Échec, réessayez.');
    });
    socket.on('connect', () => {                       // après une coupure réseau
      if (currentJob.current) socket.emit('subscribe', currentJob.current);
    });
    return () => {                                     // ménage quand l'écran disparaît
      socket.off('done');
      socket.off('failed');
      socket.off('connect');
    };
  }, []);                                              // [] = une seule fois

  async function send(event: FormEvent) {
    event.preventDefault();                            // ne pas recharger la page
    currentJob.current = '';                           // on oublie l'ancienne commande
    setStatus('Envoi...');

    const res = await fetch('/api/summaries', {        // on apporte le texte au serveur
      method: 'POST',                                  // POST = "je dépose quelque chose"
      headers: { 'Content-Type': 'application/json' }, // "je vous envoie du JSON"
      body: JSON.stringify({ text }),                  // le texte emballé
    });
    const data = await res.json();                     // le reçu du serveur
    if (!res.ok) return setStatus(data.error);         // refusé : on explique

    currentJob.current = data.jobId;                   // on garde le numéro
    setStatus('En file d’attente...');
    socket.emit('subscribe', data.jobId);              // "prévenez-moi"
  }

  return (
<form className="card" onSubmit={send}>          {/* className = nom utilisé par le CSS */}
  <h1>Résumé de texte</h1>
  <label htmlFor="text">Votre texte</label>      {/* l'étiquette du champ */}
  <textarea
    id="text"                                    /* relie le champ à son étiquette */
    value={text}
    onChange={(e) => setText(e.target.value)}
    rows={10}
    minLength={20}                               /* même minimum que votre API */
    required                                     /* interdit l'envoi à vide */
    placeholder="Collez votre texte ici…"        /* indication grisée */
  />
  <button>Résumer</button>
  {status && <p className="status">{status}</p>} {/* affiché seulement s'il y a un message */}
</form>
  );
}