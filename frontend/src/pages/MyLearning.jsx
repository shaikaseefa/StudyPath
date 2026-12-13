import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Search, Bookmark, Clock, BookOpen, Sparkles,
  ArrowRight, Trash2, MessageCircle, History
} from "lucide-react";
import "./MyLearning.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const API_URL = `${API_BASE_URL}/api/learning`;

const HISTORY_KEY = "studypath-learning-history";
const SAVED_KEY = "studypath-saved-topics";

function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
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

export default function MyLearning({ onNavigate }) {
  const [activeTab, setActiveTab] = useState("saved");
  const [search, setSearch] = useState("");
  const [savedTopics, setSavedTopics] = useState([]);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    let active = true;

    const loadTopics = async () => {
      try {
        const [historyResponse, savedResponse] = await Promise.all([
          fetch(`${API_URL}/history`),
          fetch(`${API_URL}/saved`),
        ]);

        if (!historyResponse.ok || !savedResponse.ok) {
          throw new Error("Could not load learning data.");
        }

        const [historyData, savedData] = await Promise.all([
          historyResponse.json(),
          savedResponse.json(),
        ]);

        const normalizedHistory = normalizeHistory(historyData);
        const normalizedSaved = normalizeSaved(savedData);

        if (!active) return;

        setHistory(normalizedHistory);
        setSavedTopics(normalizedSaved);

        // Keep the existing local copies synchronized for other pages.
        localStorage.setItem(HISTORY_KEY, JSON.stringify(normalizedHistory));
        localStorage.setItem(SAVED_KEY, JSON.stringify(normalizedSaved));
      } catch (error) {
        console.error("My Learning data loading error:", error);

        if (!active) return;

        // Preserve access to previously stored data if the API is unavailable.
        setHistory(readStorage(HISTORY_KEY));
        setSavedTopics(readStorage(SAVED_KEY));
      }
    };

    loadTopics();

    return () => {
      active = false;
    };
  }, []);

  const topics = activeTab === "saved" ? savedTopics : history;

  const filteredTopics = topics.filter((item) =>
    (item.topic || "").toLowerCase().includes(search.toLowerCase())
  );

  const openTopic = (topic) => {
    localStorage.setItem("studypath-pending-topic", topic);
    onNavigate?.("AI Teacher");
  };

  const removeSavedTopic = async (id) => {
    const numericId = Number(id);

    if (!Number.isInteger(numericId) || numericId <= 0) {
      alert("This saved item has an invalid ID. Your data has not been deleted.");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/saved/${numericId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Could not remove this saved concept.");
      }

      const updated = savedTopics.filter(
        (item) => String(item.id) !== String(id)
      );

      setSavedTopics(updated);
      localStorage.setItem(SAVED_KEY, JSON.stringify(updated));
    } catch (error) {
      console.error("Saved concept deletion error:", error);
      alert("Could not delete this concept from the server. Please try again.");
    }
  };

  const formatDate = (date) => {
    if (!date) return "Recently";

    const parsed = new Date(date);

    return Number.isNaN(parsed.getTime())
      ? "Recently"
      : parsed.toLocaleDateString();
  };

  return (
    <div className="learning-page">
      <div className="learning-heading">
        <div>
          <span className="learning-eyebrow">
            <Sparkles size={15} /> YOUR LEARNING SPACE
          </span>
          <h1>My Learning</h1>
          <p>Your curiosity creates your learning journey.</p>
        </div>

        <button
          className="learning-explore-btn"
          onClick={() => onNavigate?.("AI Teacher")}
        >
          <MessageCircle size={17} />
          Ask AI Teacher
        </button>
      </div>

      <div className="learning-stats">
        <motion.div
          className="learning-stat-card"
          whileHover={{ y: -4 }}
        >
          <div className="learning-stat-icon purple">
            <Bookmark size={21} />
          </div>
          <div>
            <h2>{savedTopics.length}</h2>
            <p>Saved concepts</p>
          </div>
        </motion.div>

        <motion.div
          className="learning-stat-card"
          whileHover={{ y: -4 }}
        >
          <div className="learning-stat-icon pink">
            <History size={21} />
          </div>
          <div>
            <h2>{history.length}</h2>
            <p>Topics explored</p>
          </div>
        </motion.div>
      </div>

      <div className="learning-content-card">
        <div className="learning-toolbar">
          <div className="learning-tabs">
            <button
              className={activeTab === "saved" ? "active" : ""}
              onClick={() => setActiveTab("saved")}
            >
              <Bookmark size={16} /> Saved concepts
            </button>

            <button
              className={activeTab === "history" ? "active" : ""}
              onClick={() => setActiveTab("history")}
            >
              <Clock size={16} /> Learning history
            </button>
          </div>

          <div className="learning-search">
            <Search size={17} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your concepts..."
            />
          </div>
        </div>

        {filteredTopics.length > 0 ? (
          <div className="learning-topic-list">
            {filteredTopics.map((item, index) => (
              <motion.div
                className="learning-topic-card"
                key={item.id || `${item.topic}-${index}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04 }}
              >
                <div className="learning-topic-icon">
                  <BookOpen size={21} />
                </div>

                <div className="learning-topic-info">
                  <h3>{item.topic || "Untitled concept"}</h3>
                  <p>
                    {item.subject ? `${item.subject} · ` : ""}
                    {formatDate(
                      item.askedAt || item.savedAt || item.createdAt
                    )}
                  </p>
                </div>

                <button
                  className="learning-resume-btn"
                  onClick={() => openTopic(item.topic)}
                >
                  Continue <ArrowRight size={16} />
                </button>

                {activeTab === "saved" && (
                  <button
                    className="learning-delete-btn"
                    title="Remove saved concept"
                    onClick={() => removeSavedTopic(item.id)}
                  >
                    <Trash2 size={17} />
                  </button>
                )}
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="learning-empty">
            <div className="learning-empty-icon">
              <Sparkles size={30} />
            </div>

            <h2>
              {search
                ? "No matching concepts found"
                : activeTab === "saved"
                ? "Your learning space is waiting!"
                : "Your journey starts here!"}
            </h2>

            <p>
              {search
                ? "Try searching with another keyword."
                : activeTab === "saved"
                ? "Ask AI Teacher about any concept and save the explanation here."
                : "Every concept you explore with AI Teacher will appear here."}
            </p>

            {!search && (
              <button
                className="learning-explore-btn"
                onClick={() => onNavigate?.("AI Teacher")}
              >
                Explore a concept <ArrowRight size={17} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}