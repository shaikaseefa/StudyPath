
import React, { useEffect, useRef, useState } from "react";
import {
  Send,
  Mic,
  MicOff,
  Volume2,
  Bookmark,
  Sparkles,
  BookOpen,
  Languages,
  Lightbulb,
  Bot,
  Play,
  Pause,
  Square,
  Video,
  ExternalLink,
} from "lucide-react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import "./AITeacher.css";

// Production backend hosted on Render
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const API_URL = `${API_BASE_URL}/api/learning`;
const AI_API_URL = `${API_BASE_URL}/api/ai/ask/stream`;
const TTS_API_URL = `${API_BASE_URL}/api/tts/stream`;

const supportedLanguages = [
  "English",
  "తెలుగు",
  "हिन्दी",
  "Tamil",
  "Kannada",
  "Malayalam",
];

// Read both nested and flat saved profile formats.
function getSavedStudentProfile() {
  try {
    const stored = localStorage.getItem("studypath-profile");

    if (!stored) return null;

    const parsed = JSON.parse(stored);

    if (!parsed || typeof parsed !== "object") {
      return null;
    }

    const profile =
      parsed.profile && typeof parsed.profile === "object"
        ? parsed.profile
        : parsed;

    return {
      ...profile,
      education: profile.education || "",
      course: profile.course || "",
      year: profile.year || "",
      language: profile.language || "",
    };
  } catch (error) {
    console.error("Could not read StudyPath profile:", error);
    return null;
  }
}

// Recognize class numbers such as:
// 8, Class 8, Grade 8, Standard 8, 8th Class.
function getSchoolClassNumber(yearValue) {
  const year = String(yearValue || "").trim().toLowerCase();

  if (!year) return null;

  const patterns = [
    /^(1[0-2]|[1-9])$/,
    /\b(?:class|grade|standard|std\.?)\s*(1[0-2]|[1-9])\b/i,
    /\b(1[0-2]|[1-9])(?:st|nd|rd|th)\s*(?:class|grade|standard)\b/i,
  ];

  for (const pattern of patterns) {
    const match = year.match(pattern);

    if (match) {
      const number = Number(match[1] || match[2]);

      if (number >= 1 && number <= 12) {
        return number;
      }
    }
  }

  return null;
}

// Decide the visual teaching style from the student's academic level.
function getVideoGuidance(profile) {
  if (!profile) {
    return {
      known: false,
      style: "",
      description: "",
    };
  }

  const education = String(profile.education || "")
    .trim()
    .toLowerCase();

  if (education === "school") {
    const classNumber = getSchoolClassNumber(profile.year);

    if (classNumber === null) {
      return {
        known: false,
        style: "",
        description: "",
      };
    }

    if (classNumber < 10) {
      return {
        known: true,
        style: "cartoon",
        description:
          "Simple, attractive cartoon-style short animated explanations for school students below Class 10.",
      };
    }

    return {
      known: true,
      style: "professional",
      description:
        "Professional, easy-to-understand short educational animations for Class 10 and above.",
    };
  }

  if (
    education === "intermediate" ||
    education === "diploma" ||
    education === "undergraduate" ||
    education === "postgraduate"
  ) {
    return {
      known: true,
      style: "professional",
      description:
        "Professional educational animations suited to your academic level.",
    };
  }

  return {
    known: false,
    style: "",
    description: "",
  };
}

function createVideoSearchUrl(topic, language, guidance) {
  const languageNames = {
    English: "English",
    తెలుగు: "Telugu",
    हिन्दी: "Hindi",
    Tamil: "Tamil",
    Kannada: "Kannada",
    Malayalam: "Malayalam",
  };

  const languageName = languageNames[language] || language;

  let styleQuery = "short educational animated explanation";

  if (guidance.style === "cartoon") {
    styleQuery = "short cartoon animation explanation";
  } else if (guidance.style === "professional") {
    styleQuery = "short professional educational animation explanation";
  }

  const searchText = [
    topic,
    styleQuery,
    languageName,
  ].join(" ");

  return `https://www.youtube.com/results?search_query=${encodeURIComponent(
    searchText
  )}`;
}

function formatFractionAnswer(text, question) {
  if (!/fraction/i.test(question)) return text;

  const fractionMap = {
    ab: "$\\frac{a}{b}$",
    "38": "$\\frac{3}{8}$",
    "34": "$\\frac{3}{4}$",
    "12": "$\\frac{1}{2}$",
    "14": "$\\frac{1}{4}$",
  };

  return text.replace(
    /`(ab|38|34|12|14)`/g,
    (match, value) => fractionMap[value] || match
  );
}

function prepareSpeechText(text) {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(
      /\\frac\{([^{}]+)\}\{([^{}]+)\}/g,
      "$1 divided by $2"
    )
    .replace(/\\sqrt\{([^{}]+)\}/g, "square root of $1")
    .replace(/\\times/g, " multiplied by ")
    .replace(/\\div/g, " divided by ")
    .replace(/\\pm/g, " plus or minus ")
    .replace(/\\pi/g, " pi ")
    .replace(/\\theta/g, " theta ")
    .replace(/\\alpha/g, " alpha ")
    .replace(/\\beta/g, " beta ")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[{}]/g, " ")
    .replace(/\$\$?/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_~>#|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitSpeechText(text) {
  const sentences =
    text.match(/[^.!?।]+[.!?।]+|[^.!?।]+$/g) || [text];

  const chunks = [];
  let current = "";
  const maxLength = 300;

  for (const sentence of sentences) {
    const clean = sentence.trim();
    if (!clean) continue;

    if (clean.length > maxLength) {
      if (current) {
        chunks.push(current);
        current = "";
      }

      const words = clean.split(/\s+/);
      let part = "";

      for (const word of words) {
        if ((part + " " + word).trim().length > maxLength && part) {
          chunks.push(part.trim());
          part = word;
        } else {
          part = (part + " " + word).trim();
        }
      }

      current = part;
    } else if (
      current &&
      (current + " " + clean).length > maxLength
    ) {
      chunks.push(current.trim());
      current = clean;
    } else {
      current = (current + " " + clean).trim();
    }
  }

  if (current.trim()) chunks.push(current.trim());

  return chunks;
}

function AITeacher({ onNavigate }) {
  const [topic, setTopic] = useState("");
  const [language, setLanguage] = useState("తెలుగు");
  const [listening, setListening] = useState(false);
  const [currentTopic, setCurrentTopic] = useState("");
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [answer, setAnswer] = useState("");
  const [generating, setGenerating] = useState(false);
  const [speechStatus, setSpeechStatus] = useState("idle");
  const [studentProfile, setStudentProfile] = useState(null);

  const audioContextRef = useRef(null);
  const audioSourcesRef = useRef(new Set());
  const audioNextStartRef = useRef(0);
  const ttsAbortRef = useRef(null);
  const playRequestRef = useRef(0);
  const streamFinishedRef = useRef(false);

  const browserSpeechActiveRef = useRef(false);
  const browserUtteranceRef = useRef(null);

  // Load the latest saved profile whenever AI Teacher mounts.
  useEffect(() => {
    const loadProfile = () => {
      const profile = getSavedStudentProfile();

      setStudentProfile(profile);

      if (
        profile?.language &&
        supportedLanguages.includes(profile.language)
      ) {
        setLanguage(profile.language);
      }
    };

    loadProfile();

    window.addEventListener("focus", loadProfile);

    return () => {
      window.removeEventListener("focus", loadProfile);
    };
  }, []);

  const videoGuidance = getVideoGuidance(studentProfile);

  const videoSearchUrl =
    currentTopic && videoGuidance.known
      ? createVideoSearchUrl(
          currentTopic,
          language,
          videoGuidance
        )
      : "";

  const getLanguageCode = () => {
    const codes = {
      English: "en-IN",
      తెలుగు: "te-IN",
      हिन्दी: "hi-IN",
      Tamil: "ta-IN",
      Kannada: "kn-IN",
      Malayalam: "ml-IN",
    };

    return codes[language] || "en-IN";
  };

  const updateLocalHistory = (records) => {
    localStorage.setItem(
      "studypath-learning-history",
      JSON.stringify(
        records.map((item) => ({
          id: String(item.id),
          topic: item.topic,
          askedAt: item.asked_at,
        }))
      )
    );
  };

  const updateLocalSaved = (records) => {
    localStorage.setItem(
      "studypath-saved-topics",
      JSON.stringify(
        records.map((item) => ({
          id: String(item.id),
          topic: item.topic,
          savedAt: item.saved_at,
          language: item.language,
        }))
      )
    );
  };

  const stopSpeaking = () => {
    playRequestRef.current += 1;
    streamFinishedRef.current = false;
    browserSpeechActiveRef.current = false;

    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    browserUtteranceRef.current = null;

    audioSourcesRef.current.forEach((source) => {
      try {
        source.stop();
        source.disconnect();
      } catch {}
    });

    audioSourcesRef.current.clear();

    const context = audioContextRef.current;
    audioContextRef.current = null;

    if (context && context.state !== "closed") {
      context.close().catch(console.error);
    }

    audioNextStartRef.current = 0;
    setSpeechStatus("idle");
  };

  useEffect(() => {
    return () => {
      if (ttsAbortRef.current) {
        ttsAbortRef.current.abort();
      }

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }

      audioSourcesRef.current.forEach((source) => {
        try {
          source.stop();
          source.disconnect();
        } catch {}
      });

      audioSourcesRef.current.clear();

      const context = audioContextRef.current;

      if (context && context.state !== "closed") {
        context.close().catch(console.error);
      }

      audioContextRef.current = null;
    };
  }, []);

  useEffect(() => {
    const loadLearningData = async () => {
      try {
        const [historyResponse, savedResponse] = await Promise.all([
          fetch(`${API_URL}/history`),
          fetch(`${API_URL}/saved`),
        ]);

        if (!historyResponse.ok || !savedResponse.ok) {
          throw new Error("Could not load learning data.");
        }

        const history = await historyResponse.json();
        const savedConcepts = await savedResponse.json();

        updateLocalHistory(history);
        updateLocalSaved(savedConcepts);
      } catch (error) {
        console.error("Learning data error:", error);

        setMessage(
          "Could not connect to the learning database. Please check your backend."
        );
      }
    };

    loadLearningData();

    const pending = localStorage.getItem("studypath-pending-topic");

    if (pending) {
      setTopic(pending);
      localStorage.removeItem("studypath-pending-topic");
    }
  }, []);

  const speakWithBrowser = (text, requestId) => {
    if (
      !("speechSynthesis" in window) ||
      typeof window.SpeechSynthesisUtterance === "undefined"
    ) {
      throw new Error(
        "Lumi is unavailable and this browser does not support free voice playback."
      );
    }

    const speechChunks = splitSpeechText(text);

    if (!speechChunks.length) {
      throw new Error("There is no readable text to play.");
    }

    window.speechSynthesis.cancel();

    browserSpeechActiveRef.current = true;

    setSpeechStatus("loading");
    setMessage(
      "Lumi is temporarily unavailable. Using your device's free voice instead."
    );

    let index = 0;

    const speakNext = () => {
      if (requestId !== playRequestRef.current) return;

      if (index >= speechChunks.length) {
        browserSpeechActiveRef.current = false;
        browserUtteranceRef.current = null;
        setSpeechStatus("idle");
        return;
      }

      const utterance = new SpeechSynthesisUtterance(
        speechChunks[index++]
      );

      const languageCode = getLanguageCode();

      utterance.lang = languageCode;
      utterance.rate = 0.92;
      utterance.pitch = 0.95;
      utterance.volume = 1;

      const voices = window.speechSynthesis.getVoices();

      const matchingVoice =
        voices.find(
          (voice) =>
            voice.lang.toLowerCase() === languageCode.toLowerCase()
        ) ||
        voices.find((voice) =>
          voice.lang.toLowerCase().startsWith(
            languageCode.split("-")[0].toLowerCase()
          )
        );

      if (matchingVoice) {
        utterance.voice = matchingVoice;
      }

      utterance.onstart = () => {
        if (requestId === playRequestRef.current) {
          setSpeechStatus("speaking");
        }
      };

      utterance.onend = () => {
        if (requestId === playRequestRef.current) {
          speakNext();
        }
      };

      utterance.onerror = (event) => {
        if (requestId !== playRequestRef.current) return;

        if (
          event.error === "canceled" ||
          event.error === "interrupted"
        ) {
          return;
        }

        browserSpeechActiveRef.current = false;
        browserUtteranceRef.current = null;
        setSpeechStatus("idle");

        setMessage(
          "Your device could not play this voice. Please check the available language voices in your browser or system."
        );

        console.error("Browser speech error:", event.error);
      };

      browserUtteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    };

    speakNext();
  };

  const speakAnswer = async () => {
    if (!answer || generating) return;

    const spokenText = prepareSpeechText(answer);

    if (!spokenText) {
      setMessage("There is no readable explanation to play.");
      return;
    }

    stopSpeaking();

    const requestId = playRequestRef.current;
    const controller = new AbortController();

    ttsAbortRef.current = controller;
    streamFinishedRef.current = false;
    audioNextStartRef.current = 0;

    setSpeechStatus("loading");
    setMessage("");

    let context = null;

    try {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioContextClass) {
        throw new Error("Audio streaming is not supported.");
      }

      context = new AudioContextClass({ sampleRate: 24000 });
      audioContextRef.current = context;

      if (context.state === "suspended") {
        await context.resume();
      }

      let audioWasScheduled = false;

      const scheduleAudio = (bytes) => {
        if (
          requestId !== playRequestRef.current ||
          !context ||
          context.state === "closed"
        ) {
          return;
        }

        const usableLength = bytes.length - (bytes.length % 2);

        if (usableLength < 2) return;

        const sampleCount = usableLength / 2;

        const audioBuffer = context.createBuffer(
          1,
          sampleCount,
          24000
        );

        const channelData = audioBuffer.getChannelData(0);

        const dataView = new DataView(
          bytes.buffer,
          bytes.byteOffset,
          usableLength
        );

        for (let i = 0; i < sampleCount; i++) {
          channelData[i] =
            dataView.getInt16(i * 2, true) / 32768;
        }

        const source = context.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(context.destination);

        const startTime = Math.max(
          audioNextStartRef.current,
          context.currentTime + 0.04
        );

        audioNextStartRef.current =
          startTime + audioBuffer.duration;

        audioSourcesRef.current.add(source);
        audioWasScheduled = true;

        source.onended = () => {
          audioSourcesRef.current.delete(source);
          source.disconnect();

          if (
            streamFinishedRef.current &&
            audioSourcesRef.current.size === 0
          ) {
            setSpeechStatus("idle");

            if (audioContextRef.current === context) {
              audioContextRef.current = null;
            }

            if (context.state !== "closed") {
              context.close().catch(console.error);
            }
          }
        };

        source.start(startTime);
        setSpeechStatus("speaking");
      };

      const response = await fetch(TTS_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "audio/l16",
        },
        body: JSON.stringify({
          text: spokenText,
          language,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();

        throw new Error(
          errorText || "Lumi could not generate speech."
        );
      }

      if (!response.body) {
        throw new Error("The browser cannot read the audio stream.");
      }

      const reader = response.body.getReader();
      let pendingBytes = new Uint8Array(0);

      while (true) {
        const { value, done } = await reader.read();

        if (requestId !== playRequestRef.current) {
          await reader.cancel().catch(() => {});
          return;
        }

        if (done) break;
        if (!value || value.length === 0) continue;

        const combined = new Uint8Array(
          pendingBytes.length + value.length
        );

        combined.set(pendingBytes, 0);
        combined.set(value, pendingBytes.length);

        const usableLength = combined.length - (combined.length % 2);

        pendingBytes = combined.slice(usableLength);

        if (usableLength > 0) {
          scheduleAudio(combined.slice(0, usableLength));
        }
      }

      if (pendingBytes.length >= 2) {
        scheduleAudio(pendingBytes);
      }

      if (requestId !== playRequestRef.current) return;

      streamFinishedRef.current = true;

      if (!audioWasScheduled) {
        throw new Error("Lumi returned no playable audio.");
      }

      if (audioSourcesRef.current.size === 0) {
        setSpeechStatus("idle");

        if (audioContextRef.current === context) {
          audioContextRef.current = null;
        }

        if (context.state !== "closed") {
          context.close().catch(console.error);
        }
      }

      console.log("Lumi audio stream completed.");
    } catch (error) {
      if (error.name === "AbortError") return;

      console.error("Lumi voice unavailable:", error);

      if (requestId !== playRequestRef.current) return;

      streamFinishedRef.current = false;

      audioSourcesRef.current.forEach((source) => {
        try {
          source.stop();
          source.disconnect();
        } catch {}
      });

      audioSourcesRef.current.clear();

      const activeContext = audioContextRef.current;
      audioContextRef.current = null;

      if (activeContext && activeContext.state !== "closed") {
        activeContext.close().catch(console.error);
      }

      try {
        speakWithBrowser(spokenText, requestId);
      } catch (fallbackError) {
        console.error("Free browser voice error:", fallbackError);

        setSpeechStatus("idle");

        setMessage(
          fallbackError.message ||
          "Voice playback is unavailable. You can still read your AI explanation."
        );
      }
    } finally {
      if (ttsAbortRef.current === controller) {
        ttsAbortRef.current = null;
      }
    }
  };

  const toggleSpeech = async () => {
    if (browserSpeechActiveRef.current) {
      if (speechStatus === "speaking") {
        window.speechSynthesis.pause();
        setSpeechStatus("paused");
        return;
      }

      if (speechStatus === "paused") {
        window.speechSynthesis.resume();
        setSpeechStatus("speaking");
        return;
      }

      return;
    }

    const context = audioContextRef.current;

    if (speechStatus === "loading") return;

    if (speechStatus === "speaking" && context) {
      try {
        await context.suspend();
        setSpeechStatus("paused");
      } catch (error) {
        console.error("Lumi pause error:", error);
      }

      return;
    }

    if (speechStatus === "paused" && context) {
      try {
        await context.resume();
        setSpeechStatus("speaking");
      } catch (error) {
        console.error("Lumi resume error:", error);
        setMessage("Could not resume voice. Please try again.");
      }

      return;
    }

    await speakAnswer();
  };

  const askTeacher = async (e) => {
    e.preventDefault();

    const cleanTopic = topic.trim();

    if (!cleanTopic || asking) return;

    stopSpeaking();

    setAsking(true);
    setGenerating(true);
    setMessage("");
    setAnswer("");
    setCurrentTopic(cleanTopic);
    setSaved(false);

    const controller = new AbortController();

    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, 120000);

    try {
      fetch(`${API_URL}/history`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          topic: cleanTopic,
          language,
        }),
      })
        .then(async (response) => {
          if (!response.ok) {
            throw new Error("Unable to save learning history.");
          }

          const newRecord = await response.json();

          const existingHistory = JSON.parse(
            localStorage.getItem("studypath-learning-history") || "[]"
          );

          const updatedHistory = [
            {
              id: String(newRecord.id),
              topic: newRecord.topic,
              askedAt: newRecord.asked_at,
            },
            ...existingHistory.filter(
              (item) => String(item.id) !== String(newRecord.id)
            ),
          ];

          localStorage.setItem(
            "studypath-learning-history",
            JSON.stringify(updatedHistory)
          );
        })
        .catch((error) => {
          console.error("Learning history save error:", error);
        });

      setTopic("");

      const aiResponse = await fetch(AI_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          topic: cleanTopic,
          language,
        }),
        signal: controller.signal,
      });

      if (!aiResponse.ok) {
        const errorText = await aiResponse.text();

        throw new Error(
          errorText || "Unable to generate an AI explanation."
        );
      }

      if (!aiResponse.body) {
        throw new Error(
          "Your browser does not support streaming responses."
        );
      }

      const reader = aiResponse.body.getReader();
      const decoder = new TextDecoder("utf-8");

      let buffer = "";
      let completeAnswer = "";
      let receivedAnswer = false;
      let streamFinished = false;

      const processEvent = (eventBlock) => {
        const data = eventBlock
          .split("\n")
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trimStart())
          .join("\n");

        if (!data.trim()) return;

        if (data.trim() === "[DONE]") {
          streamFinished = true;
          return;
        }

        let parsed;

        try {
          parsed = JSON.parse(data);
        } catch {
          throw new Error("Received an invalid AI response.");
        }

        if (parsed.error) {
          throw new Error(parsed.error);
        }

        if (
          typeof parsed.text === "string" &&
          parsed.text.length > 0
        ) {
          receivedAnswer = true;
          completeAnswer += parsed.text;
          setAnswer(completeAnswer);
        }
      };

      while (!streamFinished) {
        const { value, done } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        buffer = buffer.replace(/\r\n/g, "\n");

        let separatorIndex = buffer.indexOf("\n\n");

        while (separatorIndex !== -1) {
          const eventBlock = buffer.slice(0, separatorIndex);
          buffer = buffer.slice(separatorIndex + 2);

          processEvent(eventBlock);

          if (streamFinished) break;

          separatorIndex = buffer.indexOf("\n\n");
        }
      }

      buffer += decoder.decode();
      buffer = buffer.replace(/\r\n/g, "\n");

      if (!streamFinished && buffer.trim()) {
        processEvent(buffer);
      }

      if (!receivedAnswer || !completeAnswer.trim()) {
        throw new Error(
          "The AI did not return an explanation. Please try again."
        );
      }

      setAnswer(completeAnswer);

      console.log(
        "StudyPath AI answer completed. Characters:",
        completeAnswer.length
      );

      setMessage(
        "Your complete AI explanation has been generated successfully!"
      );
    } catch (error) {
      console.error("Ask Teacher error:", error);

      if (error.name === "AbortError") {
        setMessage(
          "The AI response took too long. Please try again."
        );
      } else {
        setMessage(
          error.message || "Something went wrong. Please try again."
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setAsking(false);
      setGenerating(false);
    }
  };

  const saveConcept = async () => {
    if (!currentTopic || saving || generating || !answer) return;

    setSaving(true);
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/saved`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          topic: currentTopic,
          language,
        }),
      });

      if (!response.ok) {
        throw new Error("Unable to save this concept.");
      }

      const savedRecord = await response.json();
      const savedResponse = await fetch(`${API_URL}/saved`);

      if (savedResponse.ok) {
        const savedConcepts = await savedResponse.json();
        updateLocalSaved(savedConcepts);
      } else {
        const savedTopics = JSON.parse(
          localStorage.getItem("studypath-saved-topics") || "[]"
        );

        const alreadyExists = savedTopics.some(
          (item) =>
            item.topic.toLowerCase() === currentTopic.toLowerCase()
        );

        if (!alreadyExists) {
          savedTopics.unshift({
            id: String(savedRecord.id),
            topic: savedRecord.topic,
            savedAt: savedRecord.saved_at,
            language: savedRecord.language,
          });
        }

        localStorage.setItem(
          "studypath-saved-topics",
          JSON.stringify(savedTopics)
        );
      }

      setSaved(true);

      setMessage(
        "Concept saved successfully in your learning database!"
      );
    } catch (error) {
      console.error("Save Concept error:", error);

      setMessage(
        "Unable to save this concept. Please check your backend connection."
      );
    } finally {
      setSaving(false);
    }
  };

  const startVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMessage(
        "Voice input is not supported in this browser. Try Chrome."
      );
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = getLanguageCode();
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onstart = () => {
      setListening(true);
      setMessage("Listening... Speak your question.");
    };

    recognition.onresult = (event) => {
      const spokenText = event.results[0][0].transcript;

      setTopic((previous) =>
        previous ? `${previous} ${spokenText}` : spokenText
      );

      setMessage(
        "Voice input added. You can now ask your question."
      );
    };

    recognition.onerror = () => {
      setMessage(
        "Could not capture your voice. Please try again."
      );
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognition.start();
  };

  return (
    <div className="ai-teacher-page">
      <section className="ai-welcome-card">
        <div className="ai-welcome-content">
          <span className="ai-eyebrow">
            <Sparkles size={15} /> YOUR PERSONAL AI TEACHER
          </span>

          <h2>What would you like to learn today?</h2>

          <p>
            Ask any question. Explore any concept. Learn at your own pace.
          </p>
        </div>

        <div className="ai-robot-art">
          <div className="ai-robot-glow"></div>
          <div className="ai-robot-icon">🤖</div>
          <span className="ai-floating-star">✦</span>
          <span className="ai-floating-book">📚</span>
        </div>
      </section>

      <section className="ai-question-card">
        <div className="ai-section-heading">
          <div>
            <span className="ai-small-label">START LEARNING</span>
            <h3>Ask your AI Teacher</h3>
          </div>

          <span className="ai-heading-icon">
            <Bot size={22} />
          </span>
        </div>

        <form onSubmit={askTeacher}>
          <label htmlFor="ai-language">
            <Languages size={16} /> Explanation language
          </label>

          <select
            id="ai-language"
            value={language}
            onChange={(e) => {
              stopSpeaking();
              setLanguage(e.target.value);
              setMessage("");
            }}
            disabled={asking}
          >
            {supportedLanguages.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>

          <label htmlFor="ai-topic">
            What concept are you curious about?
          </label>

          <div className="ai-input-wrapper">
            <textarea
              id="ai-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Ask about any topic you want to learn..."
              rows={4}
              disabled={asking}
            />

            <div className="ai-input-actions">
              <button
                type="button"
                className={`ai-mic-button ${
                  listening ? "listening" : ""
                }`}
                onClick={startVoiceInput}
                disabled={asking}
                title="Ask using your voice"
              >
                {listening ? (
                  <MicOff size={19} />
                ) : (
                  <Mic size={19} />
                )}

                <span>
                  {listening ? "Listening..." : "Speak"}
                </span>
              </button>

              <button
                type="submit"
                className="ai-send-button"
                disabled={!topic.trim() || asking}
              >
                {asking ? "Generating..." : "Ask Teacher"}
                <Send size={17} />
              </button>
            </div>
          </div>
        </form>

        <div className="ai-suggestions">
          <span>Try asking:</span>

          {[
            "How does gravity work?",
            "What is AI?",
            "Explain fractions",
          ].map((item) => (
            <button
              key={item}
              type="button"
              disabled={asking}
              onClick={() => setTopic(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      {currentTopic && (
        <section className="ai-answer-card">
          <div className="ai-answer-heading">
            <div className="ai-answer-icon">
              <Lightbulb size={21} />
            </div>

            <div>
              <span className="ai-small-label">YOUR QUESTION</span>
              <h3>{currentTopic}</h3>
            </div>
          </div>

          {generating && !answer ? (
            <div className="ai-backend-notice">
              <Sparkles size={20} />

              <div>
                <strong>
                  Connecting to your AI Teacher...
                </strong>

                <p>
                  Your personalized lesson is starting shortly.
                </p>
              </div>
            </div>
          ) : answer ? (
            <>
              <div className="ai-generated-answer">
                <div className="ai-generated-heading">
                  <Sparkles size={20} />

                  <strong>
                    {generating
                      ? "Your AI lesson is being generated..."
                      : "Your AI explanation is ready!"}
                  </strong>
                </div>

                <div className="ai-markdown-content">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm, remarkMath]}
                    rehypePlugins={[rehypeKatex]}
                  >
                    {formatFractionAnswer(answer, currentTopic)}
                  </ReactMarkdown>

                  {generating && (
                    <span
                      className="ai-streaming-cursor"
                      aria-label="Generating answer"
                    />
                  )}
                </div>
              </div>

              {!generating && (
                <section className="ai-video-card">
                  <div className="ai-video-heading">
                    <span className="ai-video-icon">
                      <Video size={22} />
                    </span>

                    <div>
                      <span className="ai-small-label">
                        ADAPTIVE VISUAL LEARNING
                      </span>

                      <h3>Learn this concept visually</h3>
                    </div>
                  </div>

                  {videoGuidance.known ? (
                    <>
                      <div className="ai-video-style">
                        <Sparkles size={17} />

                        <div>
                          <strong>
                            {videoGuidance.style === "cartoon"
                              ? "Cartoon-style learning"
                              : "Professional animated learning"}
                          </strong>

                          <p>{videoGuidance.description}</p>
                        </div>
                      </div>

                      <p className="ai-video-topic">
                        Topic: <strong>{currentTopic}</strong>
                      </p>

                      <p className="ai-video-language">
                        Search language: <strong>{language}</strong>
                      </p>

                      <a
                        className="ai-video-search-button"
                        href={videoSearchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Play size={17} />
                        Find relevant short videos
                        <ExternalLink size={15} />
                      </a>

                      <p className="ai-video-disclaimer">
                        These are YouTube search results, not individually
                        verified videos. Results may include videos of
                        different lengths and quality. Please check the
                        video before learning from it.
                      </p>
                    </>
                  ) : (
                    <div className="ai-video-profile-notice">
                      <p>
                        To personalize video recommendations, complete
                        your Education Level and Current Class / Year
                        in your StudyPath profile.
                      </p>

                      <button
                        type="button"
                        onClick={() => onNavigate?.("Profile")}
                      >
                        Update academic profile
                      </button>
                    </div>
                  )}
                </section>
              )}
            </>
          ) : (
            <div className="ai-backend-notice">
              <Sparkles size={20} />

              <div>
                <strong>Your question has been saved.</strong>

                <p>
                  The AI explanation could not be generated. Please try again.
                </p>
              </div>
            </div>
          )}

          <div className="ai-answer-actions">
            <button
              className={`ai-save-button ${
                saved ? "saved" : ""
              }`}
              onClick={saveConcept}
              disabled={
                saved ||
                saving ||
                generating ||
                !answer
              }
            >
              <Bookmark size={17} />

              {saving
                ? "Saving..."
                : saved
                ? "Saved"
                : "Save Concept"}
            </button>

            <button
              className="ai-speak-button"
              onClick={toggleSpeech}
              disabled={!answer || generating}
              title={
                speechStatus === "speaking"
                  ? "Pause voice"
                  : speechStatus === "paused"
                  ? "Resume voice"
                  : "Listen to explanation"
              }
            >
              {speechStatus === "loading" ? (
                <>
                  <Volume2 size={17} /> Starting voice...
                </>
              ) : speechStatus === "speaking" ? (
                <>
                  <Pause size={17} /> Pause
                </>
              ) : speechStatus === "paused" ? (
                <>
                  <Play size={17} /> Resume
                </>
              ) : (
                <>
                  <Volume2 size={17} /> Listen with Lumi
                </>
              )}
            </button>

            <button
              className="ai-speak-button"
              onClick={stopSpeaking}
              disabled={speechStatus === "idle"}
              title="Stop voice"
            >
              <Square size={15} /> Stop
            </button>

            <button
              className="ai-history-button"
              onClick={() => onNavigate?.("My Learning")}
            >
              <BookOpen size={17} /> My Learning
            </button>
          </div>
        </section>
      )}

      {message && (
        <p className="ai-status-message" role="status">
          {message}
        </p>
      )}

      <section className="ai-bottom-tip">
        <span>💡</span>

        <p>
          <strong>Learning tip:</strong> Ask questions whenever something is
          unclear. Curiosity is the first step to understanding!
        </p>
      </section>
    </div>
  );
}

export default AITeacher;
