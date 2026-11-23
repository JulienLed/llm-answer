import { Conversation, Facts, Message } from "@/app/generated/prisma/client";
import { getLLMFacts, getLLMFixGreyZone, getLlmMessage } from "./llm";
import { Mistral } from "@mistralai/mistralai";

const client = new Mistral({
  apiKey: process.env.MISTRAL_API_KEY_NEW,
});

//Construction du message à envoyer au LLM

export const mistralAPI = async (
  conversation: Conversation,
  messages: Message[],
  facts: string[],
) => {
  const content = getLlmMessage(conversation, messages, facts);

  const response = await client.chat.complete({
    model: "ministral-14b-2512",
    messages: [{ role: "user", content: content }],
  });
  if (
    response.choices[0].message?.content?.length === 0 ||
    !response.choices[0].message?.content
  )
    return { success: false as const, data: "Erreur avec le LLM" };
  return {
    success: true,
    data: response.choices[0].message?.content.toString(),
  };
};

//Obtention de la suite de facts via Mistral API

export const getFactsByMistral = async (messages: Message[]) => {
  const content = getLLMFacts(messages);

  const response = await client.chat.complete({
    model: "ministral-14b-2512",
    messages: [{ role: "user", content: content }],
    responseFormat: { type: "json_object" },
  });

  const llmResponse = response.choices[0].message?.content;
  if (typeof llmResponse !== "string")
    return { success: false as const, data: "Erreur avec le LLM" };

  const parsed = JSON.parse(llmResponse);
  if (!Array.isArray(parsed.facts))
    return { success: false as const, data: "Erreur avec le LLM" };

  return { success: true as const, data: parsed.facts as string[] };
};

//Obtention des embeddings

export const getEmbeddings = async (content: string[]) => {
  const embeddingsBatchResponse = await client.embeddings.create({
    model: "mistral-embed-2312",
    inputs: content,
  });
  return { success: true, data: embeddingsBatchResponse.data };
};

//Vérification de doublons des facts

export const getFactStatusFromGreyZone = async (
  newFact: string,
  oldFact: string,
) => {
  const content = getLLMFixGreyZone(newFact, oldFact);

  const response = await client.chat.complete({
    model: "ministral-14b-2512",
    messages: [{ role: "user", content: content }],
    responseFormat: { type: "json_object" },
  });
  const llmResponse = response.choices[0].message?.content;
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
