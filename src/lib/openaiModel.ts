/** The OpenAI model behind the AI coach. Set OPENAI_MODEL to change it without a code change. */
export const OPENAI_MODEL = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
