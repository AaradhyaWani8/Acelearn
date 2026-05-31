import { NextResponse } from 'next/server';
import { getGeminiClient } from '../../gemini';

export async function POST(req: Request) {
  try {
    const { messages, documentText } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: 'Invalid or missing messages array' }, { status: 400 });
    }

    // Safely pull the authenticated Gemini instance inside the operational runtime
    const ai = getGeminiClient();

    const systemInstruction = `
    You are Acelearn, an advanced AI study assistant tutor. 
    You have access to the context of the user's uploaded document. Use it to answer their questions accurately.
    
    Uploaded Document Context:
    ${documentText || "No document uploaded yet."}
    `;

    // Map your historical state array into format objects matching the GenAI SDK spec
    const contents = messages.map((m: any) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }]
    }));

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
      }
    });

    return NextResponse.json({ content: response.text || "" });
  } catch (error: any) {
    console.error(error);
    return NextResponse.json({ error: 'Chat routing processing failure: ' + error.message }, { status: 500 });
  }
}