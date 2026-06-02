'use client';
import { useState, useRef, useEffect } from 'react';
import { Upload, Send, ChevronLeft, ChevronRight, SkipForward, RotateCcw, CheckCircle, XCircle } from 'lucide-react';

export function FileUpload({ onUploadSuccess }: { onUploadSuccess: (data: any) => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  const handleFile = async (file: File) => {
    const allowed = ['application/pdf','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation'];
    if (!file || !allowed.includes(file.type)) { setError('Please upload a PDF or PowerPoint (.pptx) file.'); return; }
    setLoading(true); setError('');
    const formData = new FormData();
    formData.append('file', file);
    try {
      const isPPT = file.type.includes('presentation') || file.type.includes('powerpoint');
      const endpoint = isPPT ? '/api/process-ppt' : '/api/process';
      const res = await fetch(endpoint, { method: 'POST', body: formData });
      if (!res.ok) throw new Error('Failed to process document.');
      const data = await res.json();
      onUploadSuccess(data);
    } catch (err: any) {
      setError(err.message || 'An error occurred.');
    } finally { setLoading(false); }
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files?.[0]; if (f) handleFile(f); }}
      className={`upload-zone ${dragging ? 'dragging' : ''}`}
    >
      {loading ? (
        <div className="upload-loading">
          <div className="spinner-ring" />
          <p className="upload-loading-text">Analysing with AI...</p>
          <p className="upload-loading-sub">Generating flashcards, quiz & summary</p>
        </div>
      ) : (
        <label className="upload-label">
          <div className="upload-icon-wrap"><Upload className="upload-icon" /></div>
          <span className="upload-title">Drop your file here</span>
          <span className="upload-sub">or click to browse</span>
          <input type="file" accept=".pdf,.ppt,.pptx" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
          <div className="upload-badge">PDF or PPT · Max 10MB</div>
        </label>
      )}
      {error && <p className="upload-error">{error}</p>}
    </div>
  );
}

export function Flashcard({ front, back, index, total, mastery, onMastery }: {
  front: string; back: string; index: number; total: number;
  mastery: ('known' | 'unsure' | null)[]; onMastery: (i: number, v: 'known' | 'unsure') => void;
}) {
  const [flipped, setFlipped] = useState(false);
  useEffect(() => { setFlipped(false); }, [index]);

  // Space bar to flip
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); setFlipped(f => !f); } };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <div className="flashcard-scene" onClick={() => setFlipped(!flipped)}>
      <div className={`flashcard-inner ${flipped ? 'is-flipped' : ''}`}>
        <div className="flashcard-face flashcard-front">
          <span className="flashcard-label">Question</span>
          <p className="flashcard-text">{front}</p>
          <span className="flashcard-hint">Click or press Space to reveal answer</span>
        </div>
        <div className="flashcard-face flashcard-back">
          <span className="flashcard-label flashcard-label-answer">Answer</span>
          <p className="flashcard-text">{back}</p>
          <span className="flashcard-hint">Click or press Space to flip back</span>
        </div>
      </div>
    </div>
  );
}

export function QuizSection({ quizzes }: { quizzes: any[] }) {
  const total = quizzes.length;
  // Track per-question state
  const [answers, setAnswers] = useState<(string | null)[]>(new Array(total).fill(null));
  const [skipped, setSkipped] = useState<boolean[]>(new Array(total).fill(false));
  const [current, setCurrent] = useState(0);
  const [showResult, setShowResult] = useState(false);

  const answered = answers.filter(a => a !== null).length;
  const allDone = answered === total;

  const handleSelect = (opt: string) => {
    if (answers[current] !== null) return;
    const next = [...answers]; next[current] = opt; setAnswers(next);
    // auto advance after 1.6s
    setTimeout(() => {
      const nextUnanswered = findNext(next, skipped, current);
      if (nextUnanswered !== null) setCurrent(nextUnanswered);
    }, 1600);
  };

  const handleSkip = () => {
    const s = [...skipped]; s[current] = true; setSkipped(s);
    const nextIdx = findNext(answers, s, current);
    if (nextIdx !== null) setCurrent(nextIdx);
  };

  const findNext = (ans: (string|null)[], sk: boolean[], from: number) => {
    // find next unanswered, not skipped
    for (let i = from + 1; i < total; i++) { if (ans[i] === null && !sk[i]) return i; }
    for (let i = 0; i < from; i++) { if (ans[i] === null && !sk[i]) return i; }
    // all skipped ones
    for (let i = 0; i < total; i++) { if (ans[i] === null) return i; }
    return null;
  };

  const score = answers.filter((a, i) => a !== null && a.charAt(0) === quizzes[i].answer).length;

  if (showResult) {
    return (
      <div className="quiz-score">
        <div className="quiz-score-num">{score}/{total}</div>
        <div className="quiz-score-label">Questions correct</div>
        <div style={{marginTop:'12px',fontSize:'0.85rem',color:'var(--muted)'}}>
          {score === total ? '🎉 Perfect score!' : score >= total * 0.7 ? '👍 Great job!' : '📚 Keep studying!'}
        </div>
        <div className="quiz-review">
          {quizzes.map((q, i) => {
            const userAns = answers[i];
            const correct = userAns?.charAt(0) === q.answer;
            return (
              <div key={i} className={`quiz-review-item ${userAns === null ? 'skipped' : correct ? 'correct' : 'wrong'}`}>
                <div className="quiz-review-header">
                  <span className="quiz-q-num">Q{i+1}</span>
                  <span>{userAns === null ? '⏭ Skipped' : correct ? '✓ Correct' : '✗ Wrong'}</span>
                </div>
                <div className="quiz-q" style={{fontSize:'0.88rem'}}>{q.question}</div>
                {userAns && !correct && <div style={{fontSize:'0.82rem',color:'var(--teal)',marginTop:'4px'}}>Correct: {q.options.find((o:string) => o.charAt(0) === q.answer)}</div>}
              </div>
            );
          })}
        </div>
        <button className="quiz-retry-btn" onClick={() => { setAnswers(new Array(total).fill(null)); setSkipped(new Array(total).fill(false)); setCurrent(0); setShowResult(false); }}>Try Again</button>
      </div>
    );
  }

  const q = quizzes[current];
  const userAns = answers[current];

  return (
    <div className="quiz-section">
      {/* Question nav dots */}
      <div className="quiz-nav-dots">
        {quizzes.map((_, i) => {
          const a = answers[i];
          const correct = a !== null && a.charAt(0) === quizzes[i].answer;
          return (
            <button key={i} onClick={() => setCurrent(i)}
              className={`quiz-dot ${i === current ? 'active' : ''} ${a !== null ? (correct ? 'correct' : 'wrong') : skipped[i] ? 'skipped' : ''}`}
              title={`Q${i+1}`}>{i+1}</button>
          );
        })}
      </div>

      <div className="flashcard-progress">
        <div className="flashcard-progress-bar">
          <div className="flashcard-progress-fill" style={{ width: `${(answered / total) * 100}%` }} />
        </div>
        <span className="flashcard-counter">{answered}/{total} answered</span>
      </div>

      <div className="quiz-card">
        <div>
          <div className="quiz-q-num">Question {current + 1} of {total}</div>
          <div className="quiz-q">{q.question}</div>
        </div>
        <div className="quiz-options">
          {q.options.map((opt: string) => {
            const letter = opt.charAt(0);
            let cls = 'quiz-option';
            if (userAns) {
              if (letter === q.answer) cls += ' correct';
              else if (opt === userAns) cls += ' wrong';
            }
            return (
              <button key={opt} className={cls} onClick={() => handleSelect(opt)} disabled={!!userAns}>
                {opt}
              </button>
            );
          })}
        </div>
        {userAns && q.explanation && <div className="quiz-explanation">💡 {q.explanation}</div>}
        <div className="quiz-actions">
          {!userAns && (
            <button className="quiz-skip-btn" onClick={handleSkip}>
              <SkipForward size={14} /> Skip for now
            </button>
          )}
          {userAns && current < total - 1 && (
            <button className="quiz-next-btn" onClick={() => { const n = findNext(answers, skipped, current); if (n !== null) setCurrent(n); }}>
              Next <ChevronRight size={14} />
            </button>
          )}
          {allDone && (
            <button className="quiz-retry-btn" style={{margin:0}} onClick={() => setShowResult(true)}>See Results</button>
          )}
        </div>
      </div>

      <div className="quiz-nav-btns">
        <button className="nav-btn" onClick={() => setCurrent(i => Math.max(0, i - 1))} disabled={current === 0}>
          <ChevronLeft size={15} /> Prev
        </button>
        <button className="nav-btn" onClick={() => setCurrent(i => Math.min(total - 1, i + 1))} disabled={current === total - 1}>
          Next <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

export function ChatWindow({ documentText }: { documentText: string }) {
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'model'; text: string }>>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const suggestions = ['Summarise key concepts', 'What are the main topics?', 'Give me a revision tip', 'What should I study first?'];
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, loading]);

  const send = async (msg: string) => {
    if (!msg.trim() || loading) return;
    setInput('');
    // Build the full conversation synchronously so the new user message is included
    const fullConversation = [...messages, { role: 'user' as const, text: msg }];
    setMessages(fullConversation);
    setLoading(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: fullConversation.map(m => ({ role: m.role, content: m.text })),
          documentText,
        })
      });
      const data = await res.json();
      setMessages(p => [...p, { role: 'model', text: data.content || 'Something went wrong. Please try again.' }]);
    } catch {
      setMessages(p => [...p, { role: 'model', text: 'Something went wrong. Please try again.' }]);
    } finally { setLoading(false); }
  };

  return (
    <div className="chat-window">
      <div className="chat-header">
        <div className="chat-header-dot" />
        <span>AceLearn Tutor — document-grounded AI</span>
      </div>
      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="chat-empty">
            <div style={{fontSize:'2rem'}}>🎓</div>
            <p>Ask me anything from your uploaded notes</p>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`chat-msg ${m.role === 'user' ? 'chat-msg-user' : ''}`}>
            <div className={`chat-avatar ${m.role === 'user' ? 'chat-avatar-user' : 'chat-avatar-bot'}`}>
              {m.role === 'user' ? 'U' : 'A'}
            </div>
            <div className={`chat-bubble ${m.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-bot'}`}>{m.text}</div>
          </div>
        ))}
        {loading && (
          <div className="chat-msg">
            <div className="chat-avatar chat-avatar-bot">A</div>
            <div className="chat-bubble chat-bubble-bot chat-typing"><span /><span /><span /></div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      {messages.length === 0 && (
        <div className="chat-suggestions">
          {suggestions.map(s => <button key={s} className="chat-suggestion" onClick={() => send(s)}>{s}</button>)}
        </div>
      )}
      <div className="chat-input-row">
        <input type="text" value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && send(input)}
          placeholder="Ask about your document..." className="chat-input" />
        <button onClick={() => send(input)} disabled={loading} className="chat-send-btn">
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}