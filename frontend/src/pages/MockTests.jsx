
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ClipboardCheck,
  BookOpen,
  Clock,
  Target,
  Sparkles,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Trophy,
  LoaderCircle,
  AlertCircle,
  History,
  Send,
} from "lucide-react";
import "./MockTests.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const API_URL = `${API_BASE_URL}/api/mock-tests`;

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.detail || `Request failed with status ${response.status}`
    );
  }

  return data;
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds
  ).padStart(2, "0")}`;
}

function MockTests({ onNavigate }) {
  const [topics, setTopics] = useState([]);
  const [selectedTopic, setSelectedTopic] = useState("");
  const [difficulty, setDifficulty] = useState("Medium");
  const [questionCount, setQuestionCount] = useState("10");

  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState({
    tests_completed: 0,
    average_score: 0,
  });

  const [phase, setPhase] = useState("setup");
  const [test, setTest] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [remainingTime, setRemainingTime] = useState(0);
  const [result, setResult] = useState(null);

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const submittingRef = useRef(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);

    try {
      const [topicData, historyData, statsData] = await Promise.all([
        apiRequest("/topics"),
        apiRequest("/history"),
        apiRequest("/stats"),
      ]);

      setTopics(
        Array.isArray(topicData.topics) ? topicData.topics : []
      );

      setHistory(Array.isArray(historyData) ? historyData : []);
      setStats(statsData);
    } catch (err) {
      setError(err.message || "Unable to load mock test data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const startTest = async () => {
    if (!selectedTopic || generating) return;

    setGenerating(true);
    setError("");

    try {
      const generatedTest = await apiRequest("/generate", {
        method: "POST",
        body: JSON.stringify({
          topic: selectedTopic,
          difficulty,
          question_count: Number(questionCount),
        }),
      });

      if (
        !generatedTest.questions ||
        generatedTest.questions.length === 0
      ) {
        throw new Error("No questions were generated. Please try again.");
      }

      setTest(generatedTest);
      setSelectedAnswers({});
      setCurrentIndex(0);
      setResult(null);
      setRemainingTime(generatedTest.questions.length * 60);
      submittingRef.current = false;
      setPhase("test");
    } catch (err) {
      setError(err.message || "Unable to generate your test.");
    } finally {
      setGenerating(false);
    }
  };

  const submitTest = useCallback(
    async (automatic = false) => {
      if (!test || submittingRef.current) return;

      if (!automatic && !window.confirm("Are you sure you want to submit your test?")) {
        return;
      }

      submittingRef.current = true;
      setSubmitting(true);
      setError("");

      const answers = Object.entries(selectedAnswers).map(
        ([questionId, selectedAnswer]) => ({
          question_id: Number(questionId),
          selected_answer: selectedAnswer,
        })
      );

      try {
        const testResult = await apiRequest(
          `/${test.test_id}/submit`,
          {
            method: "POST",
            body: JSON.stringify({ answers }),
          }
        );

        setResult(testResult);
        setPhase("result");

        const [historyData, statsData] = await Promise.all([
          apiRequest("/history"),
          apiRequest("/stats"),
        ]);

        setHistory(historyData);
        setStats(statsData);
      } catch (err) {
        submittingRef.current = false;
        setError(err.message || "Unable to submit your test.");
      } finally {
        setSubmitting(false);
      }
    },
    [test, selectedAnswers]
  );

  useEffect(() => {
    if (phase !== "test" || submitting) return;

    if (remainingTime <= 0) {
      submitTest(true);
      return;
    }

    const timer = setTimeout(() => {
      setRemainingTime((time) => Math.max(0, time - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [phase, remainingTime, submitting, submitTest]);

  const selectAnswer = (questionId, answer) => {
    setSelectedAnswers((previous) => ({
      ...previous,
      [questionId]: answer,
    }));
  };

  const resetTest = () => {
    setPhase("setup");
    setTest(null);
    setResult(null);
    setSelectedAnswers({});
    setCurrentIndex(0);
    setRemainingTime(0);
    setError("");
    submittingRef.current = false;
  };

  const currentQuestion = test?.questions?.[currentIndex];
  const totalQuestions = test?.questions?.length || 0;
  const answeredCount = Object.keys(selectedAnswers).length;

  if (loading) {
    return (
      <div className="mock-page mock-loading">
        <LoaderCircle className="mock-spin" size={35} />
        <p>Preparing your personalized learning dashboard...</p>
      </div>
    );
  }

  return (
    <div className="mock-page">
      <section className="mock-hero">
        <div>
          <span className="mock-eyebrow">YOUR KNOWLEDGE CHECK</span>
          <h2>Ready to test what you learned?</h2>
          <p>Practice concepts, understand your mistakes and improve.</p>
        </div>
        <div className="mock-hero-icon">📝</div>
      </section>

      {error && (
        <div className="mock-error">
          <AlertCircle size={19} />
          <span>{error}</span>
          <button onClick={() => setError("")}>Dismiss</button>
        </div>
      )}

      <div className="mock-stats">
        <div className="mock-stat">
          <BookOpen />
          <div>
            <strong>{topics.length}</strong>
            <span>Available topics</span>
          </div>
        </div>

        <div className="mock-stat">
          <ClipboardCheck />
          <div>
            <strong>{stats.tests_completed}</strong>
            <span>Tests completed</span>
          </div>
        </div>

        <div className="mock-stat">
          <Target />
          <div>
            <strong>{Number(stats.average_score).toFixed(1)}%</strong>
            <span>Average score</span>
          </div>
        </div>
      </div>

      {phase === "setup" && (
        <>
          <section className="mock-builder">
            <div className="mock-heading">
              <div>
                <span className="mock-eyebrow">
                  PERSONALIZED PRACTICE
                </span>
                <h3>Create a mock test</h3>
              </div>
              <Sparkles color="#8b63cf" size={25} />
            </div>

            <label htmlFor="mock-topic">Choose a learned concept</label>

            <select
              id="mock-topic"
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
            >
              <option value="">Select a topic</option>
              {topics.map((topic) => (
                <option key={topic} value={topic}>
                  {topic}
                </option>
              ))}
            </select>

            {topics.length === 0 && (
              <p className="mock-empty">
                You haven't explored any topics yet. Ask your AI Teacher first.
                <button onClick={() => onNavigate?.("AI Teacher")}>
                  Explore a concept →
                </button>
              </p>
            )}

            <div className="mock-settings">
              <div>
                <label htmlFor="mock-difficulty">Difficulty</label>
                <select
                  id="mock-difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                >
                  <option>Easy</option>
                  <option>Medium</option>
                  <option>Hard</option>
                </select>
              </div>

              <div>
                <label htmlFor="mock-count">
                  Number of questions
                </label>
                <select
                  id="mock-count"
                  value={questionCount}
                  onChange={(e) => setQuestionCount(e.target.value)}
                >
                  <option value="5">5 Questions</option>
                  <option value="10">10 Questions</option>
                  <option value="15">15 Questions</option>
                  <option value="20">20 Questions</option>
                </select>
              </div>
            </div>

            <button
              className="mock-start"
              disabled={!selectedTopic || generating}
              onClick={startTest}
            >
              {generating ? (
                <>
                  <LoaderCircle className="mock-spin" size={18} />
                  Generating Questions...
                </>
              ) : (
                <>
                  <ClipboardCheck size={18} />
                  Generate My Test
                </>
              )}
            </button>
          </section>

          <section className="mock-tip">
            <Clock size={20} />
            <p>
              <strong>Study tip:</strong> Each question gets one minute.
              Focus on understanding rather than memorizing.
            </p>
          </section>

          <section className="mock-builder mock-history">
            <div className="mock-heading">
              <div>
                <span className="mock-eyebrow">YOUR PERFORMANCE</span>
                <h3>Recent test history</h3>
              </div>
              <History color="#8b63cf" size={24} />
            </div>

            {history.length === 0 ? (
              <p className="mock-history-empty">
                Your completed tests will appear here.
              </p>
            ) : (
              <div className="mock-history-list">
                {history.slice(0, 5).map((item) => (
                  <div className="mock-history-item" key={item.id}>
                    <div>
                      <strong>{item.topic}</strong>
                      <span>
                        {item.difficulty} · {item.question_count} questions
                      </span>
                      <span>
                        {item.completed_at
                          ? new Date(item.completed_at).toLocaleString()
                          : "Completed"}
                      </span>
                    </div>
                    <strong className="mock-history-score">
                      {Number(item.score).toFixed(0)}%
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {phase === "test" && currentQuestion && (
        <section className="mock-builder mock-test-area">
          <div className="mock-test-top">
            <div>
              <span className="mock-eyebrow">YOUR MOCK TEST</span>
              <h3>{test.topic}</h3>
              <p>{test.difficulty} difficulty</p>
            </div>

            <div
              className={`mock-timer ${
                remainingTime <= 60 ? "mock-timer-warning" : ""
              }`}
            >
              <Clock size={18} />
              <strong>{formatTime(remainingTime)}</strong>
            </div>
          </div>

          <div className="mock-progress-info">
            <span>
              Question {currentIndex + 1} of {totalQuestions}
            </span>
            <span>
              {answeredCount} answered
            </span>
          </div>

          <div className="mock-progress-track">
            <div
              style={{
                width: `${((currentIndex + 1) / totalQuestions) * 100}%`,
              }}
            />
          </div>

          <div className="mock-question">
            <span className="mock-question-number">
              QUESTION {currentIndex + 1}
            </span>
            <h3>{currentQuestion.question}</h3>

            <div className="mock-options">
              {currentQuestion.options.map((option, index) => {
                const selected =
                  selectedAnswers[currentQuestion.id] === option;

                return (
                  <button
                    key={index}
                    className={`mock-option ${
                      selected ? "mock-option-selected" : ""
                    }`}
                    onClick={() =>
                      selectAnswer(currentQuestion.id, option)
                    }
                  >
                    <span className="mock-option-letter">
                      {String.fromCharCode(65 + index)}
                    </span>
                    <span>{option}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mock-question-navigation">
            <button
              className="mock-secondary-button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((index) => index - 1)}
            >
              <ChevronLeft size={18} />
              Previous
            </button>

            {currentIndex < totalQuestions - 1 ? (
              <button
                className="mock-start"
                onClick={() => setCurrentIndex((index) => index + 1)}
              >
                Next Question
                <ChevronRight size={18} />
              </button>
            ) : (
              <button
                className="mock-submit"
                disabled={submitting}
                onClick={() => submitTest(false)}
              >
                {submitting ? (
                  <LoaderCircle className="mock-spin" size={18} />
                ) : (
                  <Send size={18} />
                )}
                Submit Test
              </button>
            )}
          </div>

          <div className="mock-question-palette">
            <strong>Question navigator</strong>
            <div>
              {test.questions.map((question, index) => (
                <button
                  key={question.id}
                  className={[
                    index === currentIndex ? "active" : "",
                    selectedAnswers[question.id] ? "answered" : "",
                  ].join(" ")}
                  onClick={() => setCurrentIndex(index)}
                >
                  {index + 1}
                </button>
              ))}
            </div>
            <p>
              Select any question number to move directly to it.
            </p>
          </div>
        </section>
      )}

      {phase === "result" && result && (
        <>
          <section className="mock-result-hero">
            <Trophy size={43} />
            <span className="mock-eyebrow">TEST COMPLETED</span>
            <h2>{result.score}%</h2>
            <p>
              You answered {result.correct_answers} out of{" "}
              {result.total_questions} questions correctly.
            </p>

            <div className="mock-result-stats">
              <div>
                <strong>{result.correct_answers}</strong>
                <span>Correct</span>
              </div>
              <div>
                <strong>{result.incorrect_answers}</strong>
                <span>Incorrect / unanswered</span>
              </div>
              <div>
                <strong>{result.total_questions}</strong>
                <span>Total</span>
              </div>
            </div>

            <button className="mock-start" onClick={resetTest}>
              <RotateCcw size={18} />
              Create Another Test
            </button>
          </section>

          <section className="mock-builder mock-review">
            <div className="mock-heading">
              <div>
                <span className="mock-eyebrow">LEARN FROM YOUR ANSWERS</span>
                <h3>Answer review</h3>
              </div>
              <BookOpen color="#8b63cf" size={24} />
            </div>

            {result.reviews.map((review, index) => (
              <article className="mock-review-item" key={review.question_id}>
                <div className="mock-review-title">
                  {review.is_correct ? (
                    <CheckCircle2 color="#249b68" />
                  ) : (
                    <XCircle color="#dc5555" />
                  )}
                  <strong>
                    Question {index + 1}: {review.question}
                  </strong>
                </div>

                <p className="mock-review-answer">
                  Your answer:{" "}
                  <strong>
                    {review.selected_answer || "Not answered"}
                  </strong>
                </p>

                <p className="mock-review-correct">
                  Correct answer: <strong>{review.correct_answer}</strong>
                </p>

                <div className="mock-explanation">
                  <strong>Explanation</strong>
                  <p>{review.explanation}</p>
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
}

export default MockTests;
