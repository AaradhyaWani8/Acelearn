import { NextResponse } from 'next/server';
import { getGeminiClient } from '../../gemini';
import JSZip from 'jszip';

export const runtime = 'nodejs';

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractTextFromXml(xml: string): string {
  const matches = xml.match(/<a:t[^>]*>([^<]*)<\/a:t>/g) || [];
  return matches
    .map(m => decodeXmlEntities(m.replace(/<a:t[^>]*>/, '').replace(/<\/a:t>/, '').trim()))
    .filter(t => t.length > 0)
    .join(' ');
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as Blob;
    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // PPTX is a ZIP archive — extract text from slides AND speaker notes
    const zip = await JSZip.loadAsync(buffer);

    const sortByIndex = (a: string, b: string) => {
      const n = (s: string) => parseInt(s.match(/\d+/)![0]);
      return n(a) - n(b);
    };

    // 1. Main slide content
    const slideFiles = Object.keys(zip.files)
      .filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .sort(sortByIndex);

    // 2. Speaker notes (often contain far more detailed text than slides)
    const noteFiles = Object.keys(zip.files)
      .filter(name => /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(name))
      .sort(sortByIndex);

    if (slideFiles.length === 0) {
      return NextResponse.json({ error: 'No slides found in presentation.' }, { status: 400 });
    }

    const sections: string[] = [];

    for (let i = 0; i < slideFiles.length; i++) {
      const slideXml = await zip.files[slideFiles[i]].async('string');
      const slideText = extractTextFromXml(slideXml);

      // Match notes by slide index (notes may not exist for every slide)
      const notePath = noteFiles[i];
      let noteText = '';
      if (notePath && zip.files[notePath]) {
        const noteXml = await zip.files[notePath].async('string');
        noteText = extractTextFromXml(noteXml);
      }

      const combined = [slideText, noteText].filter(Boolean).join(' | Notes: ');
      if (combined) sections.push(`Slide ${i + 1}: ${combined}`);
    }

    const textContext = sections.join('\n\n');

    if (!textContext.trim()) {
      return NextResponse.json({ error: 'Failed to extract text from presentation.' }, { status: 400 });
    }

    const prompt = `
    You are an elite, world-class educator. Analyze the provided PowerPoint presentation content and create a comprehensive, highly accurate study kit JSON response.

    CRITICAL INSTRUCTIONS:
    1. Return ONLY a raw JSON block — no markdown, no backticks, no extra text. Start with "{" and end with "}".
    2. You MUST generate at least 10 flashcards covering all key terms, concepts, and definitions from the slides.
    3. You MUST generate at least 5 quiz questions.
    4. Every field in the schema below is required — do not leave arrays empty.

    Required JSON schema:
    {
      "analytics": {
        "difficulty": "Beginner | Intermediate | Advanced",
        "studyTimeEstimate": "e.g., 2 Hours",
        "mainTopics": ["topic1", "topic2", "topic3"]
      },
      "summaries": {
        "short": "3-sentence high-impact summary of the entire presentation.",
        "medium": "2-paragraph detailed overview covering all major points.",
        "detailed": "Extensive breakdown of every slide topic, definitions, and key concepts."
      },
      "flashcards": [
        { "front": "What is [term]?", "back": "Clear concise definition or answer." },
        { "front": "Define [concept]", "back": "Explanation" }
      ],
      "quizzes": [
        {
          "question": "Question text",
          "options": ["A) option", "B) option", "C) option", "D) option"],
          "answer": "A",
          "explanation": "Why this answer is correct."
        }
      ],
      "examPrep": {
        "vivaQuestions": ["Short oral exam question 1", "Short oral exam question 2"],
        "formulas": ["Key formula or law if any"],
        "theoryQuestions": ["Long-form essay question 1"],
        "revisionPlan": ["Step 1: ...", "Step 2: ..."]
      }
    }

    Presentation Content:
    ${textContext}
    `;

    const ai = getGeminiClient();

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: { maxOutputTokens: 8192 },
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
