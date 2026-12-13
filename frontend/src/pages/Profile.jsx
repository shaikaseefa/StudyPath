
import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Camera,
  UserRound,
  GraduationCap,
  Brain,
  Save,
  Sparkles,
} from "lucide-react";
import "./Profile.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const API_URL = `${API_BASE_URL}/api/profile/`;

const defaultProfile = {
  name: "",
  email: "",
  education: "",
  course: "",
  year: "",
  language: "English",
  learningLevel: "Beginner",
  learningCapacity: "Normal",
  studyHours: "2 hours",
  goal: "",
};

function mapFromBackend(data) {
  return {
    name: data.name || "",
    email: data.email || "",
    education: data.education || "",
    course: data.course || "",
    year: data.year || "",
    language: data.preferredLanguage || "English",
    learningLevel: data.learningLevel || "Beginner",
    learningCapacity: data.learningPace || "Normal",
    studyHours: data.dailyStudyTime || "2 hours",
    goal: data.goal || "",
  };
}

export default function Profile({ onProfileSave }) {
  const [profile, setProfile] = useState(defaultProfile);
  const [photo, setPhoto] = useState("");
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const response = await fetch(API_URL);

        if (!response.ok) {
          throw new Error("Unable to load profile from server.");
        }

        const data = await response.json();

        if (!active) return;

        if (data) {
          const mappedProfile = {
            ...defaultProfile,
            ...mapFromBackend(data),
          };

          setProfile(mappedProfile);
          setPhoto(data.profilePhoto || "");

          localStorage.setItem(
            "studypath-profile",
            JSON.stringify({
              ...mappedProfile,
              photo: data.profilePhoto || "",
            })
          );
        } else {
          loadLocalProfile();
        }

        setError("");
      } catch (err) {
        if (!active) return;

        loadLocalProfile();

        setError(
          "Server unavailable. Your existing browser profile is shown."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    function loadLocalProfile() {
      try {
        const stored = localStorage.getItem("studypath-profile");

        if (stored) {
          const data = JSON.parse(stored);

          setProfile({
            ...defaultProfile,
            ...data,
          });

          setPhoto(data.photo || data.profilePhoto || "");
        }
      } catch {
        setProfile(defaultProfile);
        setPhoto("");
      }
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, []);

  const updateField = (field, value) => {
    setProfile((previous) => ({
      ...previous,
      [field]: value,
    }));

    setSaved(false);
    setError("");
  };

  const handlePhoto = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select an image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      alert("Please choose an image smaller than 3 MB.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setPhoto(reader.result);
      setSaved(false);
      setError("");
    };

    reader.onerror = () => {
      setError("Unable to read the selected photo. Please try again.");
    };

    reader.readAsDataURL(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setSaving(true);
    setSaved(false);
    setError("");

    const payload = {
      name: profile.name.trim(),
      email: profile.email || null,
      education: profile.education || null,
      course: profile.course || null,
      year: profile.year || null,
      goal: profile.goal || null,
      preferredLanguage: profile.language,
      learningLevel: profile.learningLevel,
      learningPace: profile.learningCapacity,
      dailyStudyTime: profile.studyHours,
      profilePhoto: photo || null,
    };

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const details = await response.text();

        throw new Error(
          details || "Profile could not be saved."
        );
      }

      const result = await response.json();

      const completeProfile = {
        ...profile,
        name: profile.name.trim(),
        photo: result.profilePhoto || photo || "",
      };

      localStorage.setItem(
        "studypath-profile",
        JSON.stringify(completeProfile)
      );

      if (onProfileSave) {
        onProfileSave(completeProfile);
      }

      setPhoto(completeProfile.photo);
      setSaved(true);
      setError("");
    } catch (err) {
      console.error("Profile save error:", err);

      setError(
        "Unable to save to the server. Please check that the backend is running and try again."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      className="profile-page"
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="profile-heading">
        <div>
          <span className="profile-eyebrow">
            <Sparkles size={15} /> YOUR PERSONAL SPACE
          </span>

          <h2>Build Your Learning Profile</h2>

          <p>
            Tell us about yourself so StudyPath can create your
            personalized learning journey.
          </p>
        </div>
      </div>

      {loading && (
        <p className="profile-success">Loading your profile...</p>
      )}

      {error && (
        <p
          role="alert"
          style={{ color: "#c0395a", marginBottom: 16 }}
        >
          {error}
        </p>
      )}

      <form className="profile-form" onSubmit={handleSubmit}>
        <section className="profile-photo-card">
          <div className="photo-preview">
            {photo ? (
              <img src={photo} alt="Student profile" />
            ) : (
              <UserRound size={54} />
            )}
          </div>

          <div className="photo-details">
            <h3>Your Profile Photo</h3>

            <p>
              Upload a photo to personalize your learning space.
            </p>

            <label className="upload-photo-button">
              <Camera size={17} /> Choose Photo

              <input
                type="file"
                accept="image/*"
                onChange={handlePhoto}
                hidden
              />
            </label>

            <small>JPG, PNG · Maximum 3 MB</small>
          </div>
        </section>

        <section className="profile-section">
          <div className="section-title">
            <UserRound />

            <div>
              <h3>Personal Information</h3>
              <p>Basic details about you</p>
            </div>
          </div>

          <div className="profile-fields">
            <label>
              Full Name *
              <input
                required
                value={profile.name}
                onChange={(e) =>
                  updateField("name", e.target.value)
                }
                placeholder="Enter your full name"
              />
            </label>

            <label>
              Email Address
              <input
                type="email"
                value={profile.email}
                onChange={(e) =>
                  updateField("email", e.target.value)
                }
                placeholder="Enter your email"
              />
            </label>
          </div>
        </section>

        <section className="profile-section">
          <div className="section-title">
            <GraduationCap />

            <div>
              <h3>Academic Details</h3>
              <p>Help us understand your education level</p>
            </div>
          </div>

          <div className="profile-fields">
            <label>
              Education Level *
              <select
                required
                value={profile.education}
                onChange={(e) =>
                  updateField("education", e.target.value)
                }
              >
                <option value="">Select education</option>
                <option>School</option>
                <option>Intermediate</option>
                <option>Diploma</option>
                <option>Undergraduate</option>
                <option>Postgraduate</option>
                <option>Other</option>
              </select>
            </label>

            <label>
              Course / Branch
              <input
                value={profile.course}
                onChange={(e) =>
                  updateField("course", e.target.value)
                }
                placeholder="e.g. B.Tech CSE (AI & ML)"
              />
            </label>

            <label>
              Current Class / Year
              <input
                value={profile.year}
                onChange={(e) =>
                  updateField("year", e.target.value)
                }
                placeholder="e.g. Class 8 or 3rd Year / 5th Semester"
              />
            </label>

            <label>
              Your Learning Goal
              <input
                value={profile.goal}
                onChange={(e) =>
                  updateField("goal", e.target.value)
                }
                placeholder="e.g. Prepare for placements"
              />
            </label>
          </div>
        </section>

        <section className="profile-section">
          <div className="section-title">
            <Brain />

            <div>
              <h3>Learning Preferences</h3>
              <p>We will adapt lessons to your learning needs</p>
            </div>
          </div>

          <div className="profile-fields">
            <label>
              Preferred Language
              <select
                value={profile.language}
                onChange={(e) =>
                  updateField("language", e.target.value)
                }
              >
                <option>English</option>
                <option>తెలుగు</option>
                <option>हिन्दी</option>
                <option>Tamil</option>
                <option>Kannada</option>
                <option>Malayalam</option>
              </select>
            </label>

            <label>
              Current Learning Level
              <select
                value={profile.learningLevel}
                onChange={(e) =>
                  updateField("learningLevel", e.target.value)
                }
              >
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </label>

            <label>
              Learning Pace
              <select
                value={profile.learningCapacity}
                onChange={(e) =>
                  updateField("learningCapacity", e.target.value)
                }
              >
                <option>Slow and detailed</option>
                <option>Normal</option>
                <option>Fast learner</option>
                <option>Need more practice</option>
              </select>
            </label>

            <label>
              Daily Available Study Time
              <select
                value={profile.studyHours}
                onChange={(e) =>
                  updateField("studyHours", e.target.value)
                }
              >
                <option>30 minutes</option>
                <option>1 hour</option>
                <option>2 hours</option>
                <option>3 hours</option>
                <option>4+ hours</option>
              </select>
            </label>
          </div>
        </section>

        <div className="profile-submit-row">
          {saved && (
            <span className="profile-success">
              ✓ Profile saved successfully!
            </span>
          )}

          <button
            type="submit"
            className="save-profile-button"
            disabled={saving || loading}
          >
            <Save size={18} />
            {saving ? "Saving..." : "Save My Profile"}
          </button>
        </div>
      </form>
    </motion.div>
  );
}
