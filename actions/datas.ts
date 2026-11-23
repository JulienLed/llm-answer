"use server";

import { auth } from "@/lib/auth";
import { prisma } from "../lib/prisma";
import { defaultContext } from "@/lib/llm";
import {
  getEmbeddings,
  getFactStatusFromGreyZone,
  getFactsByMistral,
  mistralAPI,
} from "@/lib/mistral";
import { cosineSimilarity } from "@/utils/embeddingsSimilarity";
import { sleep } from "@/utils/sleep";

//CHARACTER

export const getCharacter = async () => {
  const session = await auth();
  if (!session?.user) {
    return { success: false as const, data: "Pas d'utilisateur connecté" };
  }

  const response = await prisma.conversation.findUnique({
    where: {
      userId: session.user.id,
    },
    select: {
      character: true,
    },
  });
  if (!response) {
    return { success: false as const, data: "Pas de character configuré" };
  }

  const character = response.character;

  return { success: true, data: character };
};

export const updateCharacter = async (character: string) => {
  if (typeof character !== "string") {
    return { success: false, data: "Mauvais type d'entrée" };
  }

  const session = await auth();
  if (!session?.user) {
    return { success: false as const, data: "Pas d'utilisateur connecté" };
  }

  await deleteConversation();

  const newConversation = await createConversation(character);
  return newConversation.success
    ? { success: true as const, data: "Personnage modifié" }
    : { success: false as const, data: "Pas de character configuré" };
};

//CONVERSATION

export const getConversation = async () => {
  const session = await auth();
  //Si pas de session en cours, retourner une erreur
  if (!session?.user) {
    return { success: false as const, data: "Pas d'utilisateur connecté" };
  }
  //Vérifier la conversation existente
  const conversation = await prisma.conversation.findUnique({
    where: {
      userId: session.user.id,
    },
  });

  //Si pas de conversation, en créer une nouvelle
  if (!conversation) {
    const newConversation = await createConversation();
    return newConversation.success
      ? { success: true as const, data: newConversation.data }
      : { success: false as const, data: newConversation.data };
  }
  return { success: true as const, data: conversation };
};

//Créer une conversation
export const createConversation = async (character?: string) => {
  const session = await auth();
  //Si pas de session en cours, retourner une erreur
  if (!session?.user) {
    return { success: false as const, data: "Pas d'utilisateur connecté" };
  }
  const newConversation = await prisma.conversation.create({
    data: {
      character: character || defaultContext.character,
      rules: defaultContext.rules,
      userId: session.user.id,
    },
  });
  return { success: true as const, data: newConversation };
};

//On efface une conversation
export const deleteConversation = async () => {
  const session = await auth();
  if (!session || !session.user)
    return { success: false as const, data: "Il y a eu un problème" };

  const conversation = await getConversation();
  if (!conversation.success)
    return { success: false as const, data: "Il y a eu un problème" };

  const deletedFacts = await prisma.facts.deleteMany({
    where: {
      conversationId: conversation.data.id,
    },
  });

  const deletedMessages = await prisma.message.deleteMany({
    where: {
      conversationId: conversation.data.id,
    },
  });

  const deletedConversation = await prisma.conversation.deleteMany({
    where: {
      id: conversation.data.id,
    },
  });

  if (!deletedConversation || !deletedMessages || !deletedFacts) {
    return { success: false as const, data: "Il y a eu un problème" };
  } else {
    return { success: true as const, data: "Conversation bien supprimée" };
  }
};

//MESSAGE

//On récupère tout les messages (user et llm).
export const getMessages = async () => {
  const conversation = await getConversation();
  if (!conversation.success)
    return { success: false as const, data: conversation.data };

  //Vérifier c'est le bon utilisateur
  const user = await prisma.conversation.findUnique({
    where: {
      id: conversation.data.id,
    },
    select: {
      userId: true,
    },
  });
  const session = await auth();
  if (!session || !session.user || !user || session.user.id !== user?.userId)
    return { success: false as const, data: "Pas d'utilisateur connecté" };

  const messages = await prisma.message.findMany({
    where: {
      conversationId: conversation.data.id,
    },
    orderBy: {
      createdAt: "desc",
    },
    take: 20,
  });
  return { success: true as const, data: messages.reverse() };
};

//On sauvegarde le message du User.
export const saveUserMessage = async (inputUser: string) => {
  const conversation = await getConversation();

  if (!conversation.success)
    return { success: false as const, data: "Il y a eu une erreur" };

  const response = await prisma.message.create({
    data: {
      role: "USER",
      content: inputUser,
      conversationId: conversation.data.id,
    },
  });
  if (!response)
    return { success: false as const, data: "Il y a eu une erreur" };
  return { success: true, data: response };
};

//On sauvegarde la réponse du llm.
export const saveLLMMessage = async (input: string) => {
  const conversation = await getConversation();

  if (!conversation.success)
    return { success: false as const, data: "Il y a eu une erreur" };

  const messages = await getMessages();

  if (!messages.success)
    return { success: false as const, data: messages.data };

  const facts = await getFacts(input);

  if (!facts.success) return { success: false as const, data: facts.data };

  const message = await mistralAPI(
    conversation.data,
    messages.data,
    facts.data,
  );
  if (!message.success) return { success: false as const, data: message.data };

  const response = await prisma.message.create({
    data: {
      role: "ASSISTANT",
      content: message.data,
      conversationId: conversation.data.id,
    },
  });
  if (!response)
    return { success: false as const, data: "Il y a eu une erreur" };
  return { success: true, data: response };
};

//FACTS

//On transforme l'input user en vecteur, puis on recherche les facts qui s'en rapproche, ce qui nous permettra d'injecter ces facts dans l'appel Mistral de la réponse au user

export const getFacts = async (userInput: string) => {
  const userEmbedding = await getEmbeddings([userInput]);
  if (!userEmbedding.success)
    return { success: false as const, data: "Erreur création embedding" };

  const embedding = userEmbedding.data[0]?.embedding;

  if (!embedding)
    return { success: false as const, data: "Erreur création embedding" };

  const conversation = await getConversation();

  if (!conversation.success)
    return { success: false as const, data: "Il y a eu une erreur" };

  const facts = await prisma.facts.findMany({
    where: {
      conversationId: conversation.data.id,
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
      score: cosineSimilarity(fact.embedding, embedding),
    }))
    .filter((fact) => fact.score >= 0.8)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((fact) => fact.content);
  return { success: true as const, data: compatiblesFacts };
};

//On update les faits remarquables
export const updateFacts = async () => {
  const conversation = await getConversation();

  if (!conversation.success)
    return { success: false as const, data: "Il y a eu une erreur" };
  const messages = await getMessages();

  if (!messages.success)
    return { success: false as const, data: messages.data };

  const factsToCheck = await getFactsByMistral(messages.data);

  if (!factsToCheck.success)
    return { success: false as const, data: factsToCheck.data };

  const actualFacts = await prisma.facts.findMany({
    where: {
      conversationId: conversation.data.id,
    },
    select: {
      id: true,
      embedding: true,
      content: true,
    },
  });

  const embeddingsResults = await getEmbeddings(factsToCheck.data);
  if (!embeddingsResults.success)
    return { success: false, data: embeddingsResults.data };

  for (let i = 0; i < embeddingsResults.data.length; i++) {
    const embedding = embeddingsResults.data[i].embedding;
    if (!embedding) return;

    let bestScore = 0;
    let bestFact = null;

    for (let fact of actualFacts) {
      const score = cosineSimilarity(embedding, fact.embedding);
      if (score > bestScore) {
        bestScore = score;
        bestFact = fact;
      }
    }

    if (bestScore < 0.8) {
      await prisma.facts.create({
        data: {
          conversationId: conversation.data.id,
          content: factsToCheck.data[i],
          embedding: embedding,
        },
      });

      //A RAJOUTER SI PAS DE RATE LIMIT
      // } else if (bestScore < 0.95 && bestFact) {
      //   const response = await getFactStatusFromGreyZone(
      //     factsToCheck.data[i],
      //     bestFact.content,
      //   );
      //   if (!response.success) return { success: false, data: response.data };
      //   const greyZoneStatus = response.data;
      //   switch (greyZoneStatus.status) {
      //     case "ADD":
      //       await prisma.facts.create({
      //         data: {
      //           conversationId: conversation.data.id,
      //           content: factsToCheck.data[i],
      //           embedding: embedding,
      //         },
      //       });
      //       break;
      //     case "UPDATE":
      //       await prisma.facts.update({
      //         where: {
      //           id: bestFact.id,
      //         },
      //         data: {
      //           conversationId: conversation.data.id,
      //           content: factsToCheck.data[i],
      //           embedding: embedding,
      //         },
      //       });
      //       break;
      //     default:
      //       return;
      //   }
    }
  }
};
