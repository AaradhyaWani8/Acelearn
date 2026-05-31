import { NextResponse } from 'next/server';
import { getGeminiClient } from '../../gemini';

// Use require to safely bypass Next.js Turbopack type checking for older packages
const pdfParse = require('pdf-parse'); 

// Force Vercel to use a full Node.js environment instead of Edge runtime
export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as Blob;
    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    // Pass an empty pagerender function to prevent pdf-parse from looking for local fallback assets
    const pdfData = await pdfParse(buffer, { pagerender: () => {} });
    const textContext = pdfData.text;

    if (!textContext || !textContext.trim()) {
      return NextResponse.json({ error: 'Failed to extract text from PDF.' }, { status: 400 });
    }

    const prompt = `
    You are an elite, world-class educator. Analyze the provided study text and create a comprehensive, highly accurate study kit JSON response matching the specifications below.
    
    CRITICAL INSTRUCTION: Return ONLY a raw JSON block. No markdown syntax wrapper, no "\`\`\`json", no backticks, no trailing annotations. Start with "{" and end with "}".
    
    Format target template object structure:
    {
      "analytics": {
        "difficulty": "Beginner | Intermediate | Advanced",
        "studyTimeEstimate": "e.g., 4 Hours",
        "mainTopics": ["topic1", "topic2"]
      },
      "summaries": {
        "short": "A high-impact 3-sentence summary.",
        "medium": "A detailed 2-paragraph overview.",
        "detailed": "A highly extensive, granular breakdown of the text including core themes."
      },
      "quizzes": [
        {
          "question": "The question string",
          "options": ["A) option1", "B) option2", "C) option3", "D) option4"],
          "answer": "A",
          "explanation": "Detailed pedagogical breakdown explaining why the answer is correct."
        }
      ],
      "flashcards": [
        { "front": "Term / Question", "back": "Definition / Concise Core Answer" }
      ],
      "examPrep": {
        "vivaQuestions": ["Predictive short oral questions"],
        "formulas": ["Key equations, schemas, or fundamental laws mentioned"],
        "theoryQuestions": ["Long-form conceptual essay prompts"],
        "revisionPlan": ["Step-by-step roadmap to master this content"]
      }
    }

    Source Document Content Material:
    \${textContext}
    `;

    // Lazily load the Gemini client here to avoid static evaluation crashes during compilation
    const ai = getGeminiClient();

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    const cleanText = response.text?.trim() || '';
    const cleanJson = cleanText.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
    
    const studyKit = JSON.parse(cleanJson);
    studyKit.documentText = textContext; 

    return NextResponse.json(studyKit);
  } catch (error: any) {
    console.error(error);
    return NextResponse.json({ error: 'Server parsing crash: ' + error.message }, { status: 500 });
  }
}