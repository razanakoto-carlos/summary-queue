import { GoogleGenAI } from "@google/genai";
import './env.ts';   // doit passer avant les autres imports

export async function summarize(text: string): Promise<string> {
  if (process.env.FAKE_IA === "true") {
    await new Promise((ok) => setTimeout(ok, 3000));
    return `(Faux résumé) ${text.slice(0, 80)}...`;
  }

  const ai = new GoogleGenAI({});

  const interaction = await ai.interactions.create({
    model: process.env.GEMINI_MODEL ?? "gemini-3.8-flash",
    system_instruction: "Résume le texte fourni en 3 phrases, en français.",
    input: text,
  });

  if (!interaction.output_text) throw new Error("Reponse vide");
  return interaction.output_text
}
