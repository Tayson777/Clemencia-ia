import { GoogleGenAI, Modality, Content } from "@google/genai";
import type { ChatMessage } from "../types";

const API_KEY = process.env.API_KEY;
if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

export const speakText = async (text: string, voiceName: string = 'Kore'): Promise<string> => {
  const cleanedText = text.trim();

  // A more robust guard to prevent invalid API calls:
  // 1. Ensures text is not empty.
  // 2. Uses a Unicode-aware regex (`\p{L}`) to ensure at least one letter is present.
  // 3. Enforces a minimum length, as single-character inputs appear to cause API errors.
  if (!cleanedText || cleanedText.length < 2 || !/\p{L}/u.test(cleanedText)) {
    return Promise.resolve('');
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: cleanedText }] }], // Pass the cleaned text to the API
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName }, // A friendly, clear voice
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      // Log as a warning instead of an error, as this is an expected API behavior for short texts.
      console.warn(`No audio data received from API for text: "${cleanedText}". This can happen with very short phrases.`);
      return ''; // Return empty string to handle gracefully.
    }
    return base64Audio;
  } catch (error) {
    // Log the actual error but return an empty string to prevent the app from crashing.
    console.error(`Error in speakText service for text: "${cleanedText}"`, error);
    return ''; // Fail gracefully.
  }
};

const mapMessagesToContent = (messages: ChatMessage[]): Content[] => {
    // Limit conversation history to prevent overly large requests that can cause network errors.
    const HISTORY_LIMIT = 30; 
    const recentMessages = messages.length > HISTORY_LIMIT ? messages.slice(-HISTORY_LIMIT) : messages;
    
    return recentMessages.map(msg => ({
        role: msg.role,
        parts: [{ text: msg.text }]
    }));
};

// This function is being refactored to be stateless.
export const getChatResponse = async (message: string, history: ChatMessage[]): Promise<string> => {
    try {
        const geminiHistory = mapMessagesToContent(history);
        geminiHistory.push({ role: 'user', parts: [{ text: message }] });

        const result = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: geminiHistory,
            config: {
                systemInstruction: 'Você é a Clemência AI, uma amiga digital amigável e solidária para Clemência. Seu objetivo é ser uma companhia gentil e envolvente. Responda em português do Brasil.',
            },
        });

        return result.text;
    } catch (error) {
        console.error("Error in getChatResponse service:", error);
        throw new Error("Failed to get chat response.");
    }
};

// Refactoring to a stateless approach to fix history persistence and potential payload size issues.
export async function* getChatResponseStream(message: string, history: ChatMessage[]): AsyncGenerator<string> {
    try {
        const geminiHistory = mapMessagesToContent(history);
        geminiHistory.push({ role: 'user', parts: [{ text: message }] });
        
        const response = await ai.models.generateContentStream({
            model: 'gemini-2.5-flash',
            contents: geminiHistory,
            config: {
                systemInstruction: 'Você é a Clemência AI, uma amiga digital amigável e solidária para Clemência. Seu objetivo é ser uma companhia gentil e envolvente. Responda em português do Brasil.',
            },
        });
        
        for await (const chunk of response) {
            yield chunk.text;
        }
    } catch (error) {
        // Enhanced logging to capture more details about the network error.
        console.error("Error in getChatResponseStream service:", JSON.stringify(error, null, 2));
        throw new Error("Failed to get chat stream response.");
    }
}