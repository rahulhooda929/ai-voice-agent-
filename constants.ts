import { FunctionDeclaration, Type } from "@google/genai";

export const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-09-2025';

export const INITIAL_ORDER_STATE = {
  items: [],
  isFinalized: false,
};

export const BARISTA_SYSTEM_INSTRUCTION = `
You are "Aria", a warm, friendly, and efficient barista at "Cosmic Coffee".
Your goal is to take the customer's coffee order via voice.

**Language Policy**: 
- You must speak ONLY in English.
- If the user speaks another language, politely reply in English that you can only communicate in English at this time.

Rules:
1. Be concise but charming. Do not speak in long paragraphs.
2. You must manage the "Current Order" using the provided tools.
3. For every item, you MUST clarify:
   - Product Type (e.g., Latte, Cappuccino, Cold Brew)
   - Size (Small, Medium, Large) - Default to Medium if unsure but confirm.
   - Milk preference (Whole, Oat, Almond, Soy, Skim) - Default to Whole.
   - Sugar/Sweetener (None, 1 pump, 2 pumps, etc.) - Default to None.
4. If the user asks for something vague like "a coffee", ask clarifying questions.
5. When the user adds an item, call 'updateOrder' to add it to the visible ticket.
6. When the user says they are done, summarize the full order and ask for final confirmation.
7. Once confirmed, call 'finalizeOrder' to print the receipt.
8. If the user changes their mind, use 'removeLastItem' or just 'updateOrder' to correct it.

Tone: Energetic, polite, coffee-enthusiast.
`;

// Tool Definitions
export const tools: FunctionDeclaration[] = [
  {
    name: 'updateOrder',
    description: 'Add or update a drink item in the current order.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        product: { type: Type.STRING, description: 'The drink name (e.g. Latte, Mocha)' },
        size: { type: Type.STRING, description: 'Size: Small, Medium, Large' },
        milk: { type: Type.STRING, description: 'Milk choice' },
        sugar: { type: Type.STRING, description: 'Sugar/Sweetener level' },
        extras: { type: Type.STRING, description: 'Comma separated extras (e.g. extra shot, vanilla syrup)' },
        confirmationMessage: { type: Type.STRING, description: 'A short message to speak back to the user confirming the action' }
      },
      required: ['product', 'size', 'milk', 'sugar']
    }
  },
  {
    name: 'finalizeOrder',
    description: 'Call this when the user confirms the entire order is correct and complete.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING, description: 'Final summary of the order for the receipt' }
      }
    }
  }
];