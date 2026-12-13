import React, { useEffect, useState } from "react";
import "./MyProgress.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const API_URL = `${API_BASE_URL}/api`;

function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
}

function getDateKey(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function normalizeHistory(records) {
  return records.map((item) => ({
    ...item,
    id: String(item.id),
    askedAt: item.asked_at || item.askedAt || item.createdAt,
  }));
}

function normalizeSaved(records) {
  return records.map((item) => ({
    ...item,
    id: String(item.id),
    savedAt: item.saved_at || item.savedAt || item.createdAt,
  }));
}

function MyProgress() {
  const [history, setHistory] = useState([]);
  const [savedTopics, setSavedTopics] = useState([]);
  const [testHistory, setTestHistory] = useState([]);
  const [testStats, setTestStats] = useState({
    tests_completed: 0,
    average_score: 0,
  });

  useEffect(() => {
    let active = true;

    const loadProgress = async () => {
      const results = await Promise.allSettled([
        fetch(`${API_URL}/learning/history`),
        fetch(`${API_URL}/learning/saved`),
        fetch(`${API_URL}/mock-tests/history`),
        fetch(`${API_URL}/mock-tests/stats`),
      ]);

      if (!active) return;

      // Learning history
      if (
        results[0].status === "fulfilled" &&
        results[0].value.ok
      ) {
        try {
          const data = await results[0].value.json();
          const normalized = normalizeHistory(data);
          if (!active) return;
          setHistory(normalized);
          localStorage.setItem(
            "studypath-learning-history",
            JSON.stringify(normalized)
          );
        } catch (error) {
          console.error("Learning history parsing error:", error);
          setHistory(readStorage("studypath-learning-history"));
        }
      } else {
        setHistory(readStorage("studypath-learning-history"));
      }

      // Saved concepts
      if (
        results[1].status === "fulfilled" &&
        results[1].value.ok
      ) {
        try {
          const data = await results[1].value.json();
          const normalized = normalizeSaved(data);
          if (!active) return;
          setSavedTopics(normalized);
          localStorage.setItem(
            "studypath-saved-topics",
            JSON.stringify(normalized)
          );
        } catch (error) {
          console.error("Saved concepts parsing error:", error);
          setSavedTopics(readStorage("studypath-saved-topics"));
        }
      } else {
        setSavedTopics(readStorage("studypath-saved-topics"));
      }

      // Mock test history
      if (
        results[2].status === "fulfilled" &&
        results[2].value.ok
      ) {
        try {
          const data = await results[2].value.json();
          if (!active) return;
          setTestHistory(Array.isArray(data) ? data : []);
        } catch (error) {
          console.error("Mock test history parsing error:", error);
        }
      }

      // Mock test statistics
      if (
        results[3].status === "fulfilled" &&
        results[3].value.ok
      ) {
        try {
          const data = await results[3].value.json();
          if (!active) return;
          setTestStats(data);
        } catch (error) {
          console.error("Mock test statistics parsing error:", error);
        }
      }
    };

    loadProgress();

    return () => {
      active = false;
    };
  }, []);

  const today = new Date();

  const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setHours(0, 0, 0, 0);
    date.setDate(today.getDate() - (6 - index));

    const key = getDateKey(date);

    const count = history.filter(
      (item) => getDateKey(item.askedAt || item.createdAt) === key
    ).length;

    return {
      key,
      label: date.toLocaleDateString("en", { weekday: "short" }),
      count,
    };
  });

  const activeDates = new Set(
    history
      .map((item) => getDateKey(item.askedAt || item.createdAt))
      .filter(Boolean)
  );

  const todayKey = getDateKey(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getDateKey(yesterday);

  let streak = 0;
  let checkDate = new Date(today);

  if (!activeDates.has(todayKey)) {
    if (activeDates.has(yesterdayKey)) {
      checkDate = yesterday;
    } else {
      checkDate = null;
    }
  }

  while (checkDate) {
    const key = getDateKey(checkDate);

    if (!activeDates.has(key)) break;

    streak++;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  const weeklyHistory = history.filter((item) => {
    const dateKey = getDateKey(item.askedAt || item.createdAt);
    return lastSevenDays.some((day) => day.key === dateKey);
  });

  const weeklyUniqueTopics = new Set(
    weeklyHistory
      .map((item) => item.topic?.trim().toLowerCase())
      .filter(Boolean)
  );

  const uniqueTopics = [
    ...new Set(
      history
        .map((item) => item.topic?.trim())
        .filter(Boolean)
    ),
  ];

  const maxActivity = Math.max(
    1,
    ...lastSevenDays.map((day) => day.count)
  );

  const recentTopics = [...history]
    .sort(
      (a, b) =>
        new Date(b.askedAt || b.createdAt || 0) -
        new Date(a.askedAt || a.createdAt || 0)
    )
    .slice(0, 5);

  const completedTests = Number(testStats.tests_completed) || testHistory.length;
  const averageScore = Number(testStats.average_score) || 0;

  const latestTest = [...testHistory].sort(
    (a, b) =>
      new Date(b.completed_at || 0) - new Date(a.completed_at || 0)
  )[0];

  return (
    <section className="progress-page">
      <div className="progress-welcome">
        <div>
          <span className="progress-eyebrow">YOUR LEARNING JOURNEY</span>
          <h2>My Progress 📊</h2>
          <p>
            Every concept you explore is a step towards your goals.
          </p>
        </div>

        <div className="progress-welcome-icon">🌱</div>
      </div>

      <div className="progress-stats">
        <div className="progress-stat-card">
          <span className="stat-icon purple">📚</span>
          <div>
            <h3>{uniqueTopics.length}</h3>
            <p>Concepts explored</p>
          </div>
        </div>

        <div className="progress-stat-card">
          <span className="stat-icon pink">🔖</span>
          <div>
            <h3>{savedTopics.length}</h3>
            <p>Saved concepts</p>
          </div>
        </div>

        <div className="progress-stat-card">
          <span className="stat-icon orange">🔥</span>
          <div>
            <h3>{streak}</h3>
            <p>Current learning streak</p>
          </div>
        </div>

        <div className="progress-stat-card">
          <span className="stat-icon blue">📝</span>
          <div>
            <h3>{completedTests}</h3>
            <p>Tests completed</p>
          </div>
        </div>
      </div>

      <div className="progress-main-grid">
        <div className="progress-panel activity-panel">
          <div className="progress-panel-heading">
            <div>
              <h3>Weekly Learning Activity</h3>
              <p>Your concept exploration over the last 7 days</p>
            </div>
            <span className="panel-emoji">📈</span>
          </div>

          <div className="activity-chart">
            {lastSevenDays.map((day) => (
              <div className="activity-column" key={day.key}>
                <strong>{day.count || ""}</strong>
                <div className="activity-bar-area">
                  <div
                    className={`activity-bar ${
                      day.count > 0 ? "has-activity" : ""
                    }`}
                    style={{
                      height: `${Math.max(
                        day.count > 0 ? 12 : 4,
                        (day.count / maxActivity) * 100
                      )}%`,
                    }}
                  ></div>
                </div>
                <small>{day.label}</small>
              </div>
            ))}
          </div>

          <p className="activity-summary">
            <strong>{weeklyHistory.length}</strong> learning activities
            recorded this week.
          </p>
        </div>

        <div className="progress-panel streak-panel">
          <div className="progress-panel-heading">
            <div>
              <h3>Your Learning Streak</h3>
              <p>Build a consistent learning habit</p>
            </div>
            <span className="panel-emoji">🔥</span>
          </div>

          <div className="streak-display">
            <span>🔥</span>
            <strong>{streak}</strong>
            <small>{streak === 1 ? "Day" : "Days"}</small>
          </div>

          <p className="streak-message">
            {streak > 0
              ? "Great work! Keep your learning journey going."
              : "Explore a concept today to start your learning streak."}
          </p>
        </div>

        <div className="progress-panel performance-panel">
          <div className="progress-panel-heading">
            <div>
              <h3>Mock Test Performance</h3>
              <p>Your practice results</p>
            </div>
            <span className="panel-emoji">🎯</span>
          </div>

          {testHistory.length > 0 ? (
            <div className="empty-performance">
              <span>🏆</span>
              <h4>Latest score: {latestTest?.score ?? 0}%</h4>
              <p>
                {completedTests} tests completed · Average score:{" "}
                {averageScore}%
              </p>
            </div>
          ) : (
            <div className="empty-performance">
              <span>📝</span>
              <h4>No test results yet</h4>
              <p>
                Complete a mock test to see your scores, accuracy and
                improvement areas here.
              </p>
            </div>
          )}
        </div>

        <div className="progress-panel weekly-report-panel">
          <div className="progress-panel-heading">
            <div>
              <h3>Your Weekly Report</h3>
              <p>A summary of your recent learning</p>
            </div>
            <span className="panel-emoji">📋</span>
          </div>

          <div className="report-row">
            <span>Concepts explored</span>
            <strong>{weeklyUniqueTopics.size}</strong>
          </div>

          <div className="report-row">
            <span>Saved concepts</span>
            <strong>{savedTopics.length}</strong>
          </div>

          <div className="report-row">
            <span>Mock tests completed</span>
            <strong>{completedTests}</strong>
          </div>

          <div className="report-row">
            <span>Average test score</span>
            <strong>{completedTests > 0 ? `${averageScore}%` : "—"}</strong>
          </div>
        </div>
      </div>

      <div className="progress-panel recent-progress-panel">
        <div className="progress-panel-heading">
          <div>
            <h3>Recently Explored Concepts</h3>
            <p>Continue learning where you left off</p>
          </div>
          <span className="panel-emoji">📖</span>
        </div>

        {recentTopics.length > 0 ? (
          <div className="recent-topic-list">
            {recentTopics.map((item, index) => (
              <div
                className="recent-topic"
                key={item.id || `${item.topic}-${index}`}
              >
                <span className="recent-topic-icon">💡</span>
                <div>
                  <strong>{item.topic}</strong>
                  <small>
                    {item.askedAt
                      ? new Date(item.askedAt).toLocaleDateString()
                      : "Previously explored"}
                  </small>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="progress-empty-state">
            <span>🌱</span>
            <h4>Your learning journey starts here!</h4>
            <p>Ask your AI Teacher about a concept to see your progress.</p>
          </div>
        )}
      </div>
    </section>
  );
}

export default MyProgress;