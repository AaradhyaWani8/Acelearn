import { GoogleGenAI } from '@google/genai';

// Instead of creating the client instantly, wrap it in a function
export function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY environment variable");
  }
  
  return new GoogleGenAI({ apiKey });
}