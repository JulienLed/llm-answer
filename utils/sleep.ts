//Fonction pour éviter le rate limit de Mistral API

export const sleep = (ms: number) =>
  new Promise((response) => setTimeout(response, ms));
