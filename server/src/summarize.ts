import { GoogleGenAI } from "@google/genai";
import './env.ts';   // doit passer avant les autres imports

export async function summarize(text: string): Promise<string> {
  if (process.env.FAKE_IA === "true") {                      // mode faux résumé
    await new Promise((ok) => setTimeout(ok, 3000));
    return `(Faux résumé) ${text.slice(0, 80)}...`;
  }

  const { AI_BASE_URL, AI_API_KEY, AI_MODEL } = process.env; // les 3 réglages
  if (!AI_BASE_URL || !AI_API_KEY || !AI_MODEL) {            // il en manque un ?
    throw new Error("AI_BASE_URL, AI_API_KEY ou AI_MODEL manquant");
  }

  const response = await fetch(`${AI_BASE_URL}/chat/completions`, { // adresse + guichet commun
    method: "POST",                                          // on envoie des données
    headers: {
      Authorization: `Bearer ${AI_API_KEY}`,                 // votre badge
      "Content-Type": "application/json",                    // format du contenu
    },
    body: JSON.stringify({                                   // le formulaire, en texte
      model: AI_MODEL,
      messages: [
        { role: "system", content: "Résume le texte fourni en 3 phrases, en français." },
        { role: "user", content: text },
      ],
    }),
    signal: AbortSignal.timeout(60_000),                     // 60 secondes maximum
  });

  if (!response.ok) throw new Error(`${response.status} : ${await response.text()}`); // refus
  const data: any = await response.json();                   // on ouvre la réponse
  const summary = data.choices?.[0]?.message?.content;       // le texte produit
  if (!summary) throw new Error("Reponse vide");
  return summary;
}