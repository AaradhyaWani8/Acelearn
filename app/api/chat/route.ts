import { NextResponse } from 'next/server';
import { ai } from '../../gemini';

export async function POST(req: Request) {
  try {
    const { message, documentText, history } = await req.json();

    const systemInstruction = `
    You are a strictly grounded Document Vault AI Assistant. 
    Your core mandate is to answer the user's queries using ONLY the source material provided below.
    If the answer cannot be confidently derived directly from the document context, politely inform the student that the information lies outside the uploaded notes framework.

    Context Document Material:
    ${documentText}
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [...(history || []), { role: 'user', parts: [{ text: message }] }],
      config: {
        systemInstruction: systemInstruction
      }
    });

    return NextResponse.json({ reply: response.text });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}