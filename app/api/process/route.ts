import { NextResponse } from 'next/server';
import { getGeminiClient } from '../../gemini';

const pdfParse = require('pdf-parse-fork'); 

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as Blob & { name?: string };
    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const fileName = (file.name || '').toLowerCase();
    const fileType = (file.type || '').toLowerCase();
    
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    let textContext = '';
    let inlineFilePart: any = null;

    const isPowerpoint = 
      fileName.endsWith('.pptx') || 
      fileName.endsWith('.ppt') || 
      fileType.includes('presentation') || 
      fileType.includes('powerpoint') ||
      fileType.includes('officedocument.presentationml');

    if (isPowerpoint) {
      // Convert the PowerPoint buffer into a secure base64 string for native Gemini parsing
      const base64Data = buffer.toString('base64');
      inlineFilePart = {
        inlineData: {
          data: base64Data,
          mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
        }
      };
    } else {
      // Standard PDF processing route
      const pdfData = await pdfParse(buffer, { pagerender: () => {} });
      textContext = pdfData.text;
    }

    // Adjust prompt instructions based on file format structure
    const sourceMaterialInstruction = isPowerpoint 
      ? "Analyze the attached PowerPoint presentation slides directly to extract the core themes."
      : `Analyze the provided study text down below:\n\n${textContext}`;

    const prompt = `
    You are an elite, world-class educator. Analyze the provided study material and create a comprehensive, highly accurate study kit JSON response matching the specifications below.
    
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

    Source Material:
    ${sourceMaterialInstruction}
    `;

    const ai = getGeminiClient();

    // Construct content parts array based on format route requirements
    const contentsArray: any[] = [];
    if (isPowerpoint && inlineFilePart) {
      contentsArray.push(inlineFilePart);
    }
    contentsArray.push({ text: prompt });

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: contentsArray,
    });

    const cleanText = response.text?.trim() || '';
    const cleanJson = cleanText.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
    
    const studyKit = JSON.parse(cleanJson);
    
    // Fallback document context text for chat persistence state mapping
    studyKit.documentText = textContext || "PowerPoint Presentation Slides Material Content Asset Base Context"; 

    return NextResponse.json(studyKit);
  } catch (error: any) {
    console.error(error);
    return NextResponse.json({ error: 'Server extraction processing crash: ' + error.message }, { status: 500 });
  }
}