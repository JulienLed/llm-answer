import "server-only";
import { getEmbeddingsByAI } from "../Ai-Provider/ai";
import { prisma } from "../prisma";
import { cosineSimilarity } from "@/utils/embeddingsSimilarity";

//On transforme l'input user en vecteur, puis on recherche les facts qui s'en rapproche, ce qui nous permettra d'injecter ces facts dans l'appel Mistral de la réponse au user

export const getFacts = async (userInput: string, conversationId: number) => {
  const embedding = await getEmbeddingsByAI([userInput]);

  const facts = await prisma.facts.findMany({
    where: {
      conversationId,
    },
    select: {
      embedding: true,
      content: true,
    },
  });

  // On vérifie et obtient les 5 meilleurs facts
  const compatiblesFacts = facts
    .map((fact) => ({
      content: fact.content,
      score: cosineSimilarity(fact.embedding, embedding[0]),
    }))
    .filter((fact) => fact.score >= 0.8)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((fact) => fact.content);

  return compatiblesFacts;
};
