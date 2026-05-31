'use client';
import { useState, useEffect } from 'react';
import { FileUpload, Flashcard, QuizSection, ChatWindow } from './components';
import { RotateCcw, ChevronLeft, ChevronRight, BookOpen, Brain, MessageSquare, HelpCircle, Moon, Sun, Clock, BarChart2 } from 'lucide-react';

type Tab = 'flashcards' | 'summary' | 'quiz' | 'chat';

function AceLearnLogo({ size = 38 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 38 38"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Main A */}
      <path
        d="M9 29L19 8L29 29"
        stroke="var(--accent)"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Crossbar */}
      <path
        d="M13.5 20H24.5"
        stroke="var(--accent)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Premium accent */}
      <circle
        cx="28.5"
        cy="9.5"
        r="2.5"
        fill="var(--accent)"
      />
    </svg>
  );
}
export default function Home() {
  const [studyKit, setStudyKit] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<Tab>('flashcards');
  const [cardIndex, setCardIndex] = useState(0);
  const [mastery, setMastery] = useState<('known' | 'unsure' | null)[]>([]);
  const [dark, setDark] = useState(true);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    if (!studyKit || activeTab !== 'flashcards') return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setCardIndex(i => Math.min(studyKit.flashcards.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setCardIndex(i => Math.max(0, i - 1));
      // Space handled inside Flashcard component
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [studyKit, activeTab]);

  const handleUpload = (data: any) => {
    setStudyKit(data);
    setMastery(new Array(data.flashcards?.length || 0).fill(null));
    setCardIndex(0);
    setActiveTab('flashcards');
  };

  const setMasteryVal = (i: number, val: 'known' | 'unsure') => {
    setMastery(m => { const n = [...m]; n[i] = val; return n; });
  };

  const knownCount = mastery.filter(m => m === 'known').length;
  const unsureCount = mastery.filter(m => m === 'unsure').length;

  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: 'flashcards', label: 'Flashcards', icon: Brain },
    { id: 'summary', label: 'Summary', icon: BookOpen },
    { id: 'quiz', label: 'Quiz', icon: HelpCircle },
    { id: 'chat', label: 'Chat', icon: MessageSquare },
  ];

  return (
    <div className="page-root">
      <div className="page-content">
        <header className="site-header">
          <a href="/" className="site-logo">
            <AceLearnLogo size={38} />
            <div>
              <div>AceLearn</div>
              <div className="logo-sub">AI Study Assistant</div>
            </div>
          </a>
          <div className="header-actions">
            <button className="theme-toggle" onClick={() => setDark(d => !d)} title="Toggle theme">
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            {studyKit && (
              <button className="reset-btn" onClick={() => { setStudyKit(null); setCardIndex(0); setActiveTab('flashcards'); }}>
                <RotateCcw size={14} /> New Document
              </button>
            )}
          </div>
        </header>

        {!studyKit ? (
          <div className="hero-section">
            <div className="hero-eyebrow">✦ AI-Powered Study Tool</div>
            <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:'12px'}}>
              <h1 className="hero-title">Study <span className="hero-serif">smarter,</span><br />not harder</h1>
              <p className="hero-sub">Upload any PDF or PPT and instantly get flashcards, summaries, quizzes, and a personal AI tutor.</p>
            </div>
            <FileUpload onUploadSuccess={handleUpload} />
            <div className="hero-features">
              {['Flashcards', 'Smart Summary', 'Quiz Mode', 'AI Tutor', 'PPT Support', 'Dark Mode', 'Keyboard Nav'].map(f => (
                <div key={f} className="hero-feature-pill">{f}</div>
              ))}
            </div>
          </div>
        ) : (
          <div className="kit-section">
            {studyKit.analytics && (
              <div className="analytics-bar">
                <div className="analytic-chip"><BarChart2 size={14} /><span>{studyKit.analytics.difficulty}</span></div>
                <div className="analytic-chip"><Clock size={14} /><span>{studyKit.analytics.studyTimeEstimate}</span></div>
                {studyKit.analytics.mainTopics?.slice(0, 2).map((t: string) => (
                  <div key={t} className="analytic-chip analytic-chip-topic"><span>{t}</span></div>
                ))}
                {studyKit.flashcards?.length > 0 && (
                  <div className="score-badge">
                    <span style={{color:'var(--teal)',fontFamily:'var(--font-mono)',fontWeight:700}}>{knownCount}</span>
                    <span style={{color:'var(--dim)',fontSize:'0.75rem'}}>known</span>
                    <span style={{color:'var(--accent)',fontFamily:'var(--font-mono)',fontWeight:700,marginLeft:'6px'}}>{unsureCount}</span>
                    <span style={{color:'var(--dim)',fontSize:'0.75rem'}}>unsure</span>
                  </div>
                )}
              </div>
            )}

            <div className="tab-bar">
              {tabs.map(({ id, label, icon: Icon }) => (
                <button key={id} onClick={() => setActiveTab(id)} className={`tab-btn ${activeTab === id ? 'tab-btn-active' : ''}`}>
                  <Icon size={15} />{label}
                </button>
              ))}
            </div>

            {/* ── Flashcards ── */}
            {activeTab === 'flashcards' && studyKit.flashcards?.length > 0 && (
              <div className="flashcard-section">
                <div className="flashcard-progress">
                  <div className="flashcard-progress-bar">
                    <div className="flashcard-progress-fill" style={{ width: `${((cardIndex + 1) / studyKit.flashcards.length) * 100}%` }} />
                  </div>
                  <span className="flashcard-counter">{cardIndex + 1} / {studyKit.flashcards.length}</span>
                </div>
                <div className="mastery-row">
                  {mastery.map((m, i) => (
                    <div key={i} className={`mastery-dot ${m || ''}`}
                      onClick={() => setCardIndex(i)}
                      title={`Card ${i+1}${m ? ` — ${m}` : ''}`}
                      style={i === cardIndex ? {outline:'2px solid var(--accent)',outlineOffset:'2px'} : {}} />
                  ))}
                </div>
                <Flashcard
                  front={studyKit.flashcards[cardIndex].front}
                  back={studyKit.flashcards[cardIndex].back}
                  index={cardIndex} total={studyKit.flashcards.length}
                  mastery={mastery} onMastery={setMasteryVal}
                />
                <div className="mastery-actions">
                  <button className="mastery-btn mastery-btn-know" onClick={() => { setMasteryVal(cardIndex, 'known'); setCardIndex(i => Math.min(studyKit.flashcards.length - 1, i + 1)); }}>✓ Got it</button>
                  <button className="mastery-btn mastery-btn-unsure" onClick={() => { setMasteryVal(cardIndex, 'unsure'); setCardIndex(i => Math.min(studyKit.flashcards.length - 1, i + 1)); }}>↻ Review again</button>
                </div>
                <div className="flashcard-nav">
                  <button onClick={() => setCardIndex(i => Math.max(0, i - 1))} disabled={cardIndex === 0} className="nav-btn">
                    <ChevronLeft size={16} /> Prev
                  </button>
                  <div className="keyboard-hint">
                    <span className="kbd">←</span> prev <span className="kbd">→</span> next <span className="kbd">Space</span> flip
                  </div>
                  <button onClick={() => setCardIndex(i => Math.min(studyKit.flashcards.length - 1, i + 1))} disabled={cardIndex === studyKit.flashcards.length - 1} className="nav-btn">
                    Next <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* ── Summary ── */}
            {activeTab === 'summary' && (
              <div className="summary-section">
                {studyKit.summaries ? (
                  <>
                    {/* Quick visual summary at top */}
                    <div className="summary-hero-card">
                      <div className="summary-hero-label">Document Overview</div>
                      <p className="summary-hero-text">{studyKit.summaries.short}</p>
                      {studyKit.analytics?.mainTopics?.length > 0 && (
                        <div className="summary-topics">
                          {studyKit.analytics.mainTopics.map((t: string) => (
                            <span key={t} className="summary-topic-chip">{t}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="summary-card">
                      <div className="summary-card-header"><span className="summary-tag summary-tag-medium">Overview</span><h3>Detailed Explanation</h3></div>
                      <p>{studyKit.summaries.medium}</p>
                    </div>
                    {studyKit.summaries.detailed && (
                      <div className="summary-card">
                        <div className="summary-card-header"><span className="summary-tag summary-tag-deep">In Depth</span><h3>Full Breakdown</h3></div>
                        <p>{studyKit.summaries.detailed}</p>
                      </div>
                    )}
                    {studyKit.examPrep?.vivaQuestions?.length > 0 && (
                      <div className="summary-card">
                        <div className="summary-card-header"><span className="summary-tag summary-tag-exam">Exam Prep</span><h3>Viva Questions</h3></div>
                        <ul className="viva-list">
                          {studyKit.examPrep.vivaQuestions.map((q: string, i: number) => <li key={i}>{q}</li>)}
                        </ul>
                      </div>
                    )}
                    {studyKit.examPrep?.revisionPlan?.length > 0 && (
                      <div className="summary-card">
                        <div className="summary-card-header"><span className="summary-tag summary-tag-medium">Plan</span><h3>Revision Roadmap</h3></div>
                        <ul className="viva-list">
                          {studyKit.examPrep.revisionPlan.map((s: string, i: number) => <li key={i} style={{borderLeftColor:'var(--teal)'}}>Step {i+1}: {s}</li>)}
                        </ul>
                      </div>
                    )}
                  </>
                ) : <p className="empty-state">No summary available.</p>}
              </div>
            )}

            {/* ── Quiz ── */}
            {activeTab === 'quiz' && (
              studyKit.quizzes?.length > 0
                ? <QuizSection quizzes={studyKit.quizzes} />
                : <p className="empty-state">No quiz questions generated.</p>
            )}

            {/* ── Chat ── */}
            {activeTab === 'chat' && <ChatWindow documentText={studyKit.documentText} />}
          </div>
        )}
      </div>
    </div>
  );
}