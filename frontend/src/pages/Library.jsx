import React, { useMemo, useState } from "react";
import "./Library.css";
import "./Library.css";

function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
}

function Library({ onNavigate }) {
  const [savedTopics, setSavedTopics] = useState(() =>
    readStorage("studypath-saved-topics")
  );
  const [history] = useState(() =>
    readStorage("studypath-learning-history")
  );
  const [activeTab, setActiveTab] = useState("Saved");
  const [search, setSearch] = useState("");

  const removeSavedTopic = (id, topic) => {
    const updated = savedTopics.filter(
      (item) => item.id !== id || item.topic !== topic
    );

    setSavedTopics(updated);
    localStorage.setItem(
      "studypath-saved-topics",
      JSON.stringify(updated)
    );
  };

  const openTopic = (topic) => {
    localStorage.setItem("studypath-pending-topic", topic);
    onNavigate?.("AI Teacher");
  };

  const displayedItems = useMemo(() => {
    const source = activeTab === "Saved" ? savedTopics : history;
    const query = search.trim().toLowerCase();

    const filtered = source.filter((item) =>
      (item.topic || "").toLowerCase().includes(query)
    );

    if (activeTab === "Recent") {
      return [...filtered].sort(
        (a, b) =>
          new Date(b.askedAt || b.createdAt || 0) -
          new Date(a.askedAt || a.createdAt || 0)
      );
    }

    return filtered;
  }, [activeTab, savedTopics, history, search]);

  return (
    <section className="library-page">
      <div className="library-hero">
        <div>
          <span className="library-eyebrow">YOUR PERSONAL KNOWLEDGE SPACE</span>
          <h2>My Library 📚</h2>
          <p>
            Your saved concepts and learning discoveries, all in one place.
          </p>
        </div>
        <div className="library-hero-art">📖</div>
      </div>

      <div className="library-summary">
        <div className="library-summary-card">
          <span>🔖</span>
          <div>
            <strong>{savedTopics.length}</strong>
            <small>Saved concepts</small>
          </div>
        </div>

        <div className="library-summary-card">
          <span>💡</span>
          <div>
            <strong>{history.length}</strong>
            <small>Topics explored</small>
          </div>
        </div>
      </div>

      <div className="library-content">
        <div className="library-toolbar">
          <div className="library-tabs">
            <button
              className={activeTab === "Saved" ? "selected" : ""}
              onClick={() => setActiveTab("Saved")}
            >
              🔖 Saved Concepts
            </button>
            <button
              className={activeTab === "Recent" ? "selected" : ""}
              onClick={() => setActiveTab("Recent")}
            >
              🕘 Recently Explored
            </button>
          </div>

          <input
            type="search"
            className="library-search"
            placeholder="Search your concepts..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        {displayedItems.length > 0 ? (
          <div className="library-list">
            {displayedItems.map((item, index) => (
              <article
                className="library-item"
                key={item.id || `${item.topic}-${index}`}
              >
                <div className="library-item-icon">💡</div>

                <div className="library-item-info">
                  <h3>{item.topic || "Untitled concept"}</h3>
                  <p>
                    {activeTab === "Saved"
                      ? "Saved concept"
                      : "Previously explored"}
                    {" · "}
                    {item.savedAt || item.askedAt || item.createdAt
                      ? new Date(
                          item.savedAt || item.askedAt || item.createdAt
                        ).toLocaleDateString()
                      : "Date unavailable"}
                  </p>
                </div>

                <div className="library-item-actions">
                  <button
                    className="library-open-button"
                    onClick={() => openTopic(item.topic)}
                  >
                    Open concept →
                  </button>

                  {activeTab === "Saved" && (
                    <button
                      className="library-remove-button"
                      onClick={() =>
                        removeSavedTopic(item.id, item.topic)
                      }
                      aria-label={`Remove ${item.topic} from saved concepts`}
                      title="Remove saved concept"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="library-empty">
            <span>{search ? "🔎" : activeTab === "Saved" ? "🔖" : "📚"}</span>
            <h3>
              {search
                ? "No matching concepts"
                : activeTab === "Saved"
                  ? "Your library is waiting!"
                  : "No learning history yet"}
            </h3>
            <p>
              {search
                ? "Try another search term."
                : activeTab === "Saved"
                  ? "Save concepts from AI Teacher and find them here whenever you need them."
                  : "Explore a concept with AI Teacher and it will appear here."}
            </p>
            {!search && (
              <button
                className="library-explore-button"
                onClick={() => onNavigate?.("AI Teacher")}
              >
                Explore a concept →
              </button>
            )}
          </div>
        )}
      </div>

      <p className="library-note">
        Your library currently stores saved topics in this browser.
        Offline access to full explanations and learning materials can be
        added in a later development step.
      </p>
    </section>
  );
}

export default Library;
