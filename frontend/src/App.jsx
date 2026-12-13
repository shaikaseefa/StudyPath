
import React, { useEffect, useState } from "react";
import "./App.css";

import Profile from "./pages/Profile.jsx";
import MyLearning from "./pages/MyLearning.jsx";
import AITeacher from "./pages/AITeacher.jsx";
import MockTests from "./pages/MockTests.jsx";
import MyProgress from "./pages/MyProgress.jsx";
import Library from "./pages/Library.jsx";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const API_URL = `${API_BASE_URL}/api`;

const quickAccess = [
  { icon: "🤖", title: "Ask AI Teacher", link: "AI Teacher" },
  { icon: "📋", title: "Practice a Test", link: "Mock Tests" },
  { icon: "🔖", title: "Saved Lessons", link: "My Learning" },
  { icon: "📚", title: "Open Library", link: "Library" },
];

const navItems = [
  { icon: "⌂", label: "Home" },
  { icon: "🤖", label: "AI Teacher" },
  { icon: "📖", label: "My Learning" },
  { icon: "📋", label: "Mock Tests" },
  { icon: "↗", label: "Progress" },
  { icon: "▶", label: "Library" },
  { icon: "👤", label: "Profile" },
];

function readStoredProfile() {
  try {
    const saved = localStorage.getItem("studypath-profile");
    if (!saved) return null;

    const parsed = JSON.parse(saved);

    return parsed?.profile
      ? { ...parsed.profile, photo: parsed.photo }
      : parsed;
  } catch {
    return null;
  }
}

function getDateKey(value) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getTodayKey(date = new Date()) {
  return getDateKey(date);
}

function getStreak(history) {
  const activeDates = new Set(
    history
      .map((item) => getDateKey(item.asked_at || item.askedAt))
      .filter(Boolean)
  );

  if (activeDates.size === 0) return 0;

  const today = new Date();
  const todayKey = getTodayKey(today);

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const yesterdayKey = getTodayKey(yesterday);

  let currentDate;

  if (activeDates.has(todayKey)) {
    currentDate = today;
  } else if (activeDates.has(yesterdayKey)) {
    currentDate = yesterday;
  } else {
    return 0;
  }

  let streak = 0;

  while (activeDates.has(getTodayKey(currentDate))) {
    streak += 1;
    currentDate.setDate(currentDate.getDate() - 1);
  }

  return streak;
}

function getWeeklyActivity(history) {
  const today = new Date();
  const result = [];

  for (let index = 6; index >= 0; index -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - index);

    const key = getTodayKey(date);

    const count = history.filter(
      (item) =>
        getDateKey(item.asked_at || item.askedAt) === key
    ).length;

    result.push({
      key,
      day: date.toLocaleDateString("en", {
        weekday: "short",
      }),
      count,
    });
  }

  return result;
}

function getUniqueTopics(history) {
  const seen = new Set();

  return history.filter((item) => {
    const topic = (item.topic || "").trim();

    if (!topic) return false;

    const key = topic.toLowerCase();

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });
}

function getRecordDate(record) {
  const value =
    record?.completed_at ||
    record?.created_at ||
    record?.test_date ||
    record?.date ||
    record?.asked_at ||
    record?.askedAt;

  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function getEarliestRecord(records) {
  if (!records.length) return null;

  const datedRecords = records
    .map((record, index) => ({
      record,
      index,
      date: getRecordDate(record),
    }))
    .filter((item) => item.date);

  if (!datedRecords.length) return records[records.length - 1];

  datedRecords.sort((a, b) => a.date - b.date);

  return datedRecords[0].record;
}

function formatRecordDate(record) {
  const date = getRecordDate(record);

  if (!date) return "Date not available";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function App() {
  const [activePage, setActivePage] = useState("Home");

  const [studentName, setStudentName] = useState(
    readStoredProfile()?.name || "Student"
  );

  const [studentProfile, setStudentProfile] = useState(
    readStoredProfile()
  );

  const [language, setLanguage] = useState("English");
  const [showNotifications, setShowNotifications] = useState(false);
  const [selectedAchievement, setSelectedAchievement] = useState(null);

  const [learningHistory, setLearningHistory] = useState([]);
  const [savedConcepts, setSavedConcepts] = useState([]);
  const [testHistory, setTestHistory] = useState([]);

  const [testStats, setTestStats] = useState({
    tests_completed: 0,
    average_score: 0,
  });

  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");

  const firstName =
    studentName.trim().split(" ")[0] || "Student";

  useEffect(() => {
    let cancelled = false;

    async function loadDashboardData() {
      setDashboardLoading(true);
      setDashboardError("");

      const endpoints = [
        { key: "profile", url: `${API_URL}/profile/` },
        { key: "history", url: `${API_URL}/learning/history` },
        { key: "saved", url: `${API_URL}/learning/saved` },
        { key: "tests", url: `${API_URL}/mock-tests/history` },
        { key: "stats", url: `${API_URL}/mock-tests/stats` },
      ];

      const results = await Promise.allSettled(
        endpoints.map(async (endpoint) => {
          const response = await fetch(endpoint.url);

          if (!response.ok) {
            throw new Error(`${endpoint.key} request failed`);
          }

          return response.json();
        })
      );

      if (cancelled) return;

      const data = {};

      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          data[endpoints[index].key] = result.value;
        }
      });

      if (data.profile) {
        setStudentProfile(data.profile);

        if (data.profile.name) {
          setStudentName(data.profile.name);
        }
      }

      if (Array.isArray(data.history)) {
        setLearningHistory(data.history);
      }

      if (Array.isArray(data.saved)) {
        setSavedConcepts(data.saved);
      }

      if (Array.isArray(data.tests)) {
        setTestHistory(data.tests);
      }

      if (data.stats) {
        setTestStats(data.stats);
      }

      const failedRequests = results.filter(
        (result) => result.status === "rejected"
      ).length;

      if (failedRequests === endpoints.length) {
        setDashboardError(
          "Unable to connect to the StudyPath server. Please check that the backend is running."
        );
      } else if (failedRequests > 0) {
        setDashboardError(
          "Some dashboard information could not be loaded. Available information is shown."
        );
      }

      setDashboardLoading(false);
    }

    loadDashboardData();

    return () => {
      cancelled = true;
    };
  }, [activePage]);

  // Refresh profile information after saving it.
  const handleProfileSave = (data) => {
    setStudentName(data.name || "Student");
    setStudentProfile(data);

    setActivePage("Home");
  };

  const uniqueTopics = getUniqueTopics(learningHistory);
  const weeklyActivity = getWeeklyActivity(learningHistory);
  const currentStreak = getStreak(learningHistory);

  const weeklyTotal = weeklyActivity.reduce(
    (total, item) => total + item.count,
    0
  );

  const maximumActivity = Math.max(
    ...weeklyActivity.map((item) => item.count),
    1
  );

  const completedTests = Number(
    testStats.tests_completed ?? testHistory.length
  );

  const firstLearning = getEarliestRecord(learningHistory);
  const firstTest = getEarliestRecord(testHistory);

  const perfectTest = testHistory.find(
    (test) => Number(test.score) === 100
  );

  // All achievements are based on actual available records.
  const achievements = [
    {
      id: "first-learning",
      icon: "🌟",
      title: "First Learning",
      color: "gold",
      unlocked: learningHistory.length >= 1,
      progress: learningHistory.length >= 1
        ? "Unlocked"
        : "Explore your first topic",
      detail: firstLearning
        ? `Your first recorded learning activity was "${firstLearning.topic}".`
        : "Ask your AI Teacher a question and explore your first topic.",
      record: firstLearning,
      recordType: "learning",
    },
    {
      id: "curious-learner",
      icon: "📚",
      title: "Curious Learner",
      color: "orange",
      unlocked: uniqueTopics.length >= 5,
      progress: `${Math.min(uniqueTopics.length, 5)} / 5 unique topics`,
      detail:
        uniqueTopics.length >= 5
          ? "You have explored at least five different topics. Keep your curiosity alive!"
          : `Explore ${5 - uniqueTopics.length} more different ${
              5 - uniqueTopics.length === 1 ? "topic" : "topics"
            } to unlock this achievement.`,
      record: null,
      recordType: "topics",
    },
    {
      id: "first-test",
      icon: "👑",
      title: "First Test",
      color: "pink",
      unlocked: completedTests >= 1,
      progress: completedTests >= 1
        ? "Unlocked"
        : "Complete your first mock test",
      detail: firstTest
        ? "You have a completed mock test in your records."
        : "Take and submit your first mock test to unlock this achievement.",
      record: firstTest,
      recordType: "test",
    },
    {
      id: "perfect-score",
      icon: "🏆",
      title: "Perfect Score",
      color: "green",
      unlocked: Boolean(perfectTest),
      progress: perfectTest
        ? "100% score achieved"
        : "Earn 100% in a mock test",
      detail: perfectTest
        ? "You achieved a perfect score in a recorded mock test. Excellent work!"
        : "Keep practising. Score 100% in a mock test to unlock this achievement.",
      record: perfectTest,
      recordType: "perfect",
    },
  ];

  const openAchievement = (achievement) => {
    setSelectedAchievement(achievement);
  };

  const closeAchievement = () => {
    setSelectedAchievement(null);
  };

  const goToAchievementPage = () => {
    const achievement = selectedAchievement;

    setSelectedAchievement(null);

    if (
      achievement?.recordType === "learning" ||
      achievement?.recordType === "topics"
    ) {
      setActivePage("My Learning");
    } else if (
      achievement?.recordType === "test" ||
      achievement?.recordType === "perfect"
    ) {
      setActivePage("Mock Tests");
    }
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">📚</div>
          <h2>StudyPath</h2>
          <p>
            Learn Smarter.
            <br />
            Grow Better.
          </p>
        </div>

        <nav className="navigation">
          {navItems.map((item) => (
            <button
              key={item.label}
              className={`nav-item ${
                activePage === item.label ? "active" : ""
              }`}
              onClick={() => {
                setActivePage(item.label);
                setShowNotifications(false);
              }}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="dream-card">
            <div className="dream-crown">👑</div>
            <h3>Dream Big...</h3>
            <p>Keep Learning!</p>
            <span>✨</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="welcome">
            <h1>
              Hello, {firstName}! <span>👋</span>
            </h1>
            <p>Learn at your pace. Achieve your goals!</p>
          </div>

          <div className="top-actions">
            <select
              className="language-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Select language"
            >
              <option>English</option>
              <option>తెలుగు</option>
              <option>हिन्दी</option>
              <option>Tamil</option>
              <option>Kannada</option>
            </select>

            <button
              className="notification-button"
              onClick={() =>
                setShowNotifications(!showNotifications)
              }
              aria-label="Notifications"
            >
              ♧
            </button>

            <button
              className="profile-button"
              onClick={() => setActivePage("Profile")}
              aria-label="Open profile"
            >
              <span className="avatar">👤</span>
              <span>⌄</span>
            </button>

            {showNotifications && (
              <div className="notification-panel">
                <h3>Notifications</h3>
                <p>No notifications yet.</p>
                <small>
                  Updates will appear here when they are available.
                </small>
              </div>
            )}
          </div>
        </header>

        {activePage === "Home" ? (
          <section className="dashboard-grid">
            {dashboardError && (
              <div
                className="panel"
                style={{ gridColumn: "1 / -1" }}
              >
                <p>{dashboardError}</p>
              </div>
            )}

            <div className="hero-card">
              <div className="hero-content">
                <span className="goal-tag">
                  🎯{" "}
                  {studentProfile?.goal
                    ? "Your Learning Goal"
                    : "Your Personalized Learning"}
                </span>

                <h2>
                  {studentProfile?.goal
                    ? studentProfile.goal
                    : "Your learning journey"}
                  {!studentProfile?.goal && (
                    <>
                      <br />
                      starts here
                    </>
                  )}
                </h2>

                <p>
                  Explore concepts, understand ideas and learn
                  at your own pace, one step at a time.
                </p>

                <button
                  className="primary-button"
                  onClick={() => setActivePage("AI Teacher")}
                >
                  Ask AI Teacher <span>→</span>
                </button>
              </div>

              <div className="hero-art">
                <div className="hero-glow"></div>
                <div className="floating-book">📖</div>
                <div className="hero-student">✧</div>
                <div className="hero-note">You Got This! 💜</div>
                <div className="floating-star star-one">✦</div>
                <div className="floating-star star-two">✧</div>
              </div>
            </div>

            <div className="streak-card panel">
              <h3>Your Daily Streak 🔥</h3>

              <div className="streak-main">
                <div>
                  <strong>{currentStreak}</strong>
                  <b>{currentStreak === 1 ? "Day" : "Days"}</b>
                  <p>
                    {currentStreak > 0
                      ? "Keep it going!"
                      : "Start your learning streak!"}
                  </p>
                </div>

                <div className="fire-badge">🔥</div>
              </div>

              <div className="week-days">
                {weeklyActivity.map((item) => {
                  const isActive = item.count > 0;
                  const isToday = item.key === getTodayKey();

                  return (
                    <div className="day" key={item.key}>
                      <span
                        className={
                          isActive
                            ? "completed"
                            : isToday
                              ? "today"
                              : ""
                        }
                      >
                        {isActive ? "✓" : isToday ? "★" : "·"}
                      </span>
                      <small>{item.day}</small>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="progress-card panel">
              <div className="panel-heading">
                <h3>📊 Your Learning Progress</h3>
                <span>This Week</span>
              </div>

              <div className="progress-content">
                <div className="progress-ring">
                  <div className="ring-inner">
                    <strong>{weeklyTotal}</strong>
                  </div>
                </div>

                <div className="bar-chart">
                  {weeklyActivity.map((item) => (
                    <div className="bar-column" key={item.key}>
                      <div
                        className="bar"
                        style={{
                          height: `${
                            item.count > 0
                              ? Math.max(
                                  8,
                                  (item.count / maximumActivity) * 100
                                )
                              : 0
                          }%`,
                        }}
                        title={`${item.count} learning activities`}
                      ></div>
                      <small>{item.day}</small>
                    </div>
                  ))}
                </div>
              </div>

              <p className="progress-caption">
                Learning activities this week
              </p>
            </div>

            <div className="learning-card panel">
              <div className="panel-heading">
                <h3>📍 Your Learning Path</h3>
                <button onClick={() => setActivePage("My Learning")}>
                  View All →
                </button>
              </div>

              <div className="learning-path">
                {uniqueTopics.length > 0 ? (
                  uniqueTopics.slice(0, 3).map((item) => (
                    <div
                      className="path-item"
                      key={item.topic.toLowerCase()}
                    >
                      <div className="path-icon">📘</div>
                      <h4>{item.topic}</h4>
                      <strong>Explored</strong>
                    </div>
                  ))
                ) : (
                  <p>
                    Your explored topics will appear here after
                    you start learning with AI Teacher.
                  </p>
                )}
              </div>
            </div>

            <div className="videos-card panel">
              <div className="panel-heading">
                <h3>▶ Recommended Videos</h3>
                <button onClick={() => setActivePage("AI Teacher")}>
                  Explore →
                </button>
              </div>

              <div className="video-preview">
                <div className="video-thumbnail">
                  <span>📘</span>
                  <small>StudyPath</small>
                </div>

                <div className="video-info">
                  <h4>
                    {uniqueTopics.length > 0
                      ? `Continue learning ${uniqueTopics[0].topic}`
                      : "Discover a topic to learn"}
                  </h4>
                  <p>Personalized learning</p>
                  <small>
                    Ask AI Teacher to explore your topic.
                  </small>
                </div>
              </div>

              <p className="demo-note">
                No external video is displayed until a relevant
                resource can be verified.
              </p>
            </div>

            <div className="quick-card panel">
              <div className="panel-heading">
                <h3>⚡ Quick Access</h3>
              </div>

              <div className="quick-grid">
                {quickAccess.map((item) => (
                  <button
                    className="quick-item"
                    key={item.title}
                    onClick={() => setActivePage(item.link)}
                  >
                    <span>{item.icon}</span>
                    <strong>{item.title}</strong>
                  </button>
                ))}
              </div>
            </div>

            <div className="achievements-card panel">
              <div className="panel-heading">
                <h3>🏆 Achievements</h3>
                <button onClick={() => setActivePage("Progress")}>
                  See All →
                </button>
              </div>

              <div className="achievement-list">
                {achievements.map((item) => (
                  <button
                    type="button"
                    className={`achievement ${item.color} ${
                      item.unlocked ? "achievement-unlocked" : "achievement-locked"
                    }`}
                    key={item.id}
                    onClick={() => openAchievement(item)}
                    aria-label={`${item.title}: ${item.progress}. Open details`}
                    title="View achievement details"
                  >
                    <span>{item.icon}</span>
                    <strong>{item.title}</strong>
                    <small>
                      {item.unlocked ? "Earned" : "Locked"}
                    </small>
                  </button>
                ))}
              </div>
            </div>

            <div className="help-card">
              <div className="robot">🤖</div>
              <div>
                <h3>Need help?</h3>
                <p>Ask your AI Teacher anytime!</p>
                <button onClick={() => setActivePage("AI Teacher")}>
                  Chat Now →
                </button>
              </div>
            </div>
          </section>
        ) : activePage === "AI Teacher" ? (
          <AITeacher onNavigate={setActivePage} />
        ) : activePage === "Profile" ? (
          <Profile onProfileSave={handleProfileSave} />
        ) : activePage === "My Learning" ? (
          <MyLearning onNavigate={setActivePage} />
        ) : activePage === "Mock Tests" ? (
          <MockTests onNavigate={setActivePage} />
        ) : activePage === "Progress" ? (
          <MyProgress />
        ) : activePage === "Library" ? (
          <Library onNavigate={setActivePage} />
        ) : (
          <section className="placeholder-page panel">
            <div className="placeholder-icon">✨</div>
            <h2>{activePage}</h2>
            <p>
              Your {activePage} workspace will be built in the next
              development steps.
            </p>
            <button
              className="primary-button"
              onClick={() => setActivePage("Home")}
            >
              ← Back to Dashboard
            </button>
          </section>
        )}

        <footer className="footer">
          StudyPath · Your journey, your pace. 💜
        </footer>
      </main>

      {/* Achievement details dialog */}
      {selectedAchievement && (
        <div
          className="achievement-modal-backdrop"
          onClick={closeAchievement}
          role="presentation"
        >
          <section
            className="achievement-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="achievement-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="achievement-modal-close"
              onClick={closeAchievement}
              aria-label="Close achievement details"
            >
              ×
            </button>

            <div className="achievement-modal-icon">
              {selectedAchievement.icon}
            </div>

            <span className="achievement-modal-label">
              {selectedAchievement.unlocked
                ? "ACHIEVEMENT EARNED"
                : "YOUR NEXT MILESTONE"}
            </span>

            <h2 id="achievement-modal-title">
              {selectedAchievement.title}
            </h2>

            <p>{selectedAchievement.detail}</p>

            <div className="achievement-modal-progress">
              <strong>
                {selectedAchievement.unlocked
                  ? "Completed"
                  : "Your progress"}
              </strong>
              <span>{selectedAchievement.progress}</span>
            </div>

            {selectedAchievement.record && (
              <div className="achievement-record">
                <strong>
                  {selectedAchievement.recordType === "learning"
                    ? "Learning activity"
                    : "Mock test record"}
                </strong>

                <p>
                  {selectedAchievement.record.topic ||
                    selectedAchievement.record.title ||
                    selectedAchievement.record.name ||
                    "Recorded activity"}
                </p>

                <small>
                  {formatRecordDate(selectedAchievement.record)}
                </small>

                {selectedAchievement.recordType === "perfect" && (
                  <p>
                    Score: {Number(selectedAchievement.record.score)}%
                  </p>
                )}
              </div>
            )}

            {selectedAchievement.recordType === "topics" &&
              uniqueTopics.length > 0 && (
                <div className="achievement-record">
                  <strong>Your explored topics</strong>
                  <ul>
                    {uniqueTopics.map((item, index) => (
                      <li key={`${item.topic}-${index}`}>
                        {item.topic}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            <div className="achievement-modal-actions">
              {selectedAchievement.recordType !== "none" && (
                <button
                  type="button"
                  className="achievement-modal-primary"
                  onClick={goToAchievementPage}
                >
                  {selectedAchievement.recordType === "learning" ||
                  selectedAchievement.recordType === "topics"
                    ? "Open My Learning"
                    : "Open Mock Tests"}
                  →
                </button>
              )}

              <button
                type="button"
                className="achievement-modal-secondary"
                onClick={closeAchievement}
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
