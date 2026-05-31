import { NextResponse } from 'next/server';
import { getGeminiClient } from '../../gemini';
import fs from 'fs';
import path from 'path';

const pdfParse = require('pdf-parse-fork'); 
const officeParser = require('officeparser');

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

    // Bulletproof verification matching extensions OR MIME type keys
    const isPowerpoint = 
      fileName.endsWith('.pptx') || 
      fileName.endsWith('.ppt') || 
      fileType.includes('presentation') || 
      fileType.includes('powerpoint');

    if (isPowerpoint) {
      // Create a secure fallback random file name string structure
      const safeName = fileName || `presentation-\${Date.now()}.pptx`;
      const tempFilePath = path.join('/tmp', `upload-\${Date.now()}-\${safeName}`);
      
      fs.writeFileSync(tempFilePath, buffer);
      
      try {
        textContext = await officeParser.parseOfficeAsync(tempFilePath);
      } finally {
        if (fs.existsSync(tempFilePath)) {
          fs.unlinkSync(tempFilePath);
        }
      }
    } else {
      // PDF Route
      const pdfData = await pdfParse(buffer, { pagerender: () => {} });
      textContext = pdfData.text;
    }

    if (!textContext || !textContext.trim()) {
      return NextResponse.json({ error: 'Failed to extract text text content data from the document.' }, { status: 400 });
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
    return NextResponse.json({ error: 'Server extraction processing crash: ' + error.message }, { status: 500 });
  }
}