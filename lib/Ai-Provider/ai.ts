import { Conversation, Message } from "@/app/generated/prisma/client";
import {
  getConversationRules,
  getLLMFacts,
  getLLMFixGreyZone,
  getLlmMessage,
} from "../llm";
import { Mistral } from "@mistralai/mistralai";
import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";

const mistral = new Mistral({
  apiKey: process.env.MISTRAL_API_KEY_NEW,
});

const gemini = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const groqModel = "openai/gpt-oss-20b";
const geminiModel = "gemini-3.8-flash";
const geminiEmbeddingModel = "gemini-embedding-2";

//Construction du message à envoyer au LLM

export const GetLLMAnswer = async (
  conversation: Conversation,
  messages: Message[],
  facts: string[],
) => {
  const content = getLlmMessage(facts);
  const rules = getConversationRules(conversation);
  //Les règles, le contexte et les faits partent ensemble dans le message system
  const systemPrompt = rules + "\n" + content;

  if (process.env.AI_PROVIDER === "mistral") {
    const response = await mistral.chat.complete({
      model: "ministral-3b-2512",
      messages: [
        { role: "system", content: systemPrompt },
        ...messages.map((message) => ({
          role:
            message.role === "USER"
              ? ("user" as const)
              : ("assistant" as const),
          content: message.content,
        })),
      ],
    });

    if (
      response.choices[0].message?.content?.length === 0 ||
      !response.choices[0].message?.content
    )
      throw new Error(`Erreur avec ${process.env.AI_PROVIDER}`);

    return response.choices[0].message?.content.toString();
  } else if (process.env.AI_PROVIDER === "gemini") {
    //Gemini reçoit tout en un seul texte : règles, faits puis historique
    const history = messages
      .map((message) => `${message.role} : ${message.content}`)
      .join("\n");
    const response = await gemini.interactions.create({
      model: geminiModel,
      input:
        systemPrompt +
        "\nDans l'historique, ASSISTANT désigne ton personnage (toi) et USER désigne l'utilisateur.\n" +
        `Historique de la conversation :\n${history}`,
    });

    if (!response.output_text)
      throw new Error(`Erreur avec ${process.env.AI_PROVIDER}`);

    return response.output_text;
  } else if (process.env.AI_PROVIDER === "groq") {
    const response = await groq.chat.completions.create({
      model: groqModel,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages.map((message) => ({
          role:
            message.role === "USER"
              ? ("user" as const)
              : ("assistant" as const),
          content: message.content,
        })),
      ],
    });
    const llmResponse = response.choices[0].message.content;

    if (!llmResponse) throw new Error(`Erreur avec ${process.env.AI_PROVIDER}`);

    return llmResponse;
  } else {
    throw new Error("Mauvais provider AI");
  }
};

//Obtention de la suite de facts via Mistral API

export const getFactsByAI = async (messages: Message[]) => {
  const content = getLLMFacts(messages);

  if (process.env.AI_PROVIDER === "mistral") {
    const response = await mistral.chat.complete({
      model: "ministral-14b-2512",
      messages: [{ role: "user", content: content }],
      responseFormat: { type: "json_object" },
    });

    const llmResponse = response.choices[0].message?.content;
    if (typeof llmResponse !== "string")
      throw new Error(`Erreur avec ${process.env.AI_PROVIDER}`);

    const parsed = JSON.parse(llmResponse);
    if (!Array.isArray(parsed.facts))
      throw new Error(`Erreur avec ${process.env.AI_PROVIDER}`);

    return parsed.facts as string[];
  } else if (process.env.AI_PROVIDER === "gemini") {
    const response = await gemini.interactions.create({
      model: geminiModel,
      input: content,
      response_format: { type: "text", mime_type: "application/json" },
    });

    const llmResponse = response.output_text;
    if (typeof llmResponse !== "string")
      throw new Error(`Erreur avec ${process.env.AI_PROVIDER}`);

    const parsed = JSON.parse(llmResponse);
    if (!Array.isArray(parsed.facts))
      throw new Error(`Erreur avec ${process.env.AI_PROVIDER}`);

    return parsed.facts as string[];
  } else if (process.env.AI_PROVIDER === "groq") {
    const response = await groq.chat.completions.create({
      messages: [{ role: "user", content: content }],
      model: groqModel,
      response_format: { type: "json_object" },
    });
    const llmResponse = response.choices[0].message.content;
    if (typeof llmResponse !== "string")
      throw new Error(`Erreur avec ${process.env.AI_PROVIDER}`);

    const parsed = JSON.parse(llmResponse);
    if (!Array.isArray(parsed.facts))
      throw new Error(`Erreur avec ${process.env.AI_PROVIDER}`);

    return parsed.facts as string[];
  } else {
    throw new Error("Mauvais provider AI");
  }
};

//Obtention des embeddings

export const getEmbeddingsByAI = async (content: string[]) => {
  if (content.length === 0) return [];

  if (process.env.AI_PROVIDER === "mistral") {
    const embeddingsBatchResponse = await mistral.embeddings.create({
      model: "mistral-embed-2312",
      inputs: content,
    });
    const vectors = embeddingsBatchResponse.data.map((item) => {
      if (!item.embedding?.length)
        throw new Error("Embedding manquant dans la réponse de l'IA");
      return item.embedding;
    });

    return vectors;
  } else if (process.env.AI_PROVIDER === "gemini") {
    const embeddingsBatchResponse = await gemini.models.embedContent({
      model: geminiEmbeddingModel,
      contents: content.map((text) => ({ parts: [{ text }] })),
    });

    if (!embeddingsBatchResponse.embeddings?.length)
      throw new Error("Embedding manquant dans la réponse de l'IA");

    const vectors = embeddingsBatchResponse.embeddings.map((item) => {
      if (!item.values)
        throw new Error("Embedding manquant dans la réponse de l'IA");
      return item.values;
    });

    return vectors;
  } else {
    const embeddingsBatchResponse = await gemini.models.embedContent({
      model: geminiEmbeddingModel,
      contents: content.map((text) => ({ parts: [{ text }] })),
    });

    if (!embeddingsBatchResponse.embeddings?.length)
      throw new Error("Embedding manquant dans la réponse de l'IA");

    const vectors = embeddingsBatchResponse.embeddings.map((item) => {
      if (!item.values)
        throw new Error("Embedding manquant dans la réponse de l'IA");
      return item.values;
    });

    return vectors;
  }
};

//Vérification de doublons des facts

export const getFactStatusFromGreyZone = async (
  newFact: string,
  oldFact: string,
) => {
  const content = getLLMFixGreyZone(newFact, oldFact);

  if (process.env.AI_PROVIDER === "mistral") {
    const response = await mistral.chat.complete({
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
      throw new Error(`Pas de réponse correcte de ${process.env.AI_PROVIDER}`);
    return JSON.parse(llmResponse);
  } else if (process.env.AI_PROVIDER === "gemini") {
    const response = await gemini.interactions.create({
      model: geminiModel,
      input: content,
      response_format: { type: "text", mime_type: "application/json" },
    });
    const llmResponse = response.output_text;
    if (
      llmResponse?.length === 0 ||
      !llmResponse ||
      typeof llmResponse !== "string"
    )
      throw new Error(`Pas de réponse correcte de ${process.env.AI_PROVIDER}`);
    return JSON.parse(llmResponse);
  } else if (process.env.AI_PROVIDER === "groq") {
    const response = await groq.chat.completions.create({
      messages: [{ role: "user", content: content }],
      model: groqModel,
      response_format: { type: "json_object" },
    });
    const llmResponse = response.choices[0].message.content;
    if (
      llmResponse?.length === 0 ||
      !llmResponse ||
      typeof llmResponse !== "string"
    )
      throw new Error(`Pas de réponse correcte de ${process.env.AI_PROVIDER}`);
    return JSON.parse(llmResponse);
  } else {
    throw new Error(`Mauvais provider AI`);
  }
};
