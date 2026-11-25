import { Conversation, Message } from "@/app/generated/prisma/client";
import { getLLMFacts, getLLMFixGreyZone, getLlmMessage } from "../llm";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({});

// const interaction = await ai.interactions.create({
//   model: "gemini-4-hydrogen",
//   input: "Explain how AI works in a few words",
// });
// console.log(interaction.output_text);

//Construction du message à envoyer au LLM

export const googleAPI = async (
  conversation: Conversation,
  messages: Message[],
  facts: string[],
) => {
  const content = getLlmMessage(conversation, messages, facts);

  const response = await ai.interactions.create({
    model: "gemini-3.8-flash",
    input: content,
  });
  return response.output_text
    ? {
        success: true,
        data: response.output_text,
      }
    : { success: false as const, data: "Erreur avec le LLM" };
};

//Obtention de la suite de facts via Mistral API

export const getFactsByGemini = async (messages: Message[]) => {
  const content = getLLMFacts(messages);

  const response = await ai.interactions.create({
    model: "gemini-3.8-flash",
    input: content,
    response_format: { type: "text", mime_type: "application/json" },
  });

  const llmResponse = response.output_text;
  if (typeof llmResponse !== "string")
    return { success: false as const, data: "Erreur avec le LLM" };

  const parsed = JSON.parse(llmResponse);
  if (!Array.isArray(parsed.facts))
    return { success: false as const, data: "Erreur avec le LLM" };

  return { success: true as const, data: parsed.facts as string[] };
};

//Obtention des embeddings

export const getEmbeddings = async (content: string[]) => {
  const embeddingsBatchResponse = await ai.models.embedContent({
    model: "gemini-embedding-2",
    contents: content,
  });
  return { success: true, data: embeddingsBatchResponse.embeddings };
};

//Vérification de doublons des facts

export const getFactStatusFromGreyZone = async (
  newFact: string,
  oldFact: string,
) => {
  const content = getLLMFixGreyZone(newFact, oldFact);

  const response = await ai.interactions.create({
    model: "gemini-3.8-flash",
    input: content,
    response_format: { type: "text", mime_type: "application/json" },
  });
  const llmResponse = response.output_text;
  if (
    llmResponse?.length === 0 ||
    !llmResponse ||
    typeof llmResponse !== "string"
  )
    return { success: false as const, data: "Erreur avec le LLM" };
  return {
    success: true,
    data: JSON.parse(llmResponse),
  };
};
