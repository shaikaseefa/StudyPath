# StudyPath – AI-Powered Personalized Learning Platform

**From Confusion to Mastery.**

StudyPath is an AI-powered personalized learning platform designed to make education more accessible, understandable and engaging. It helps students learn concepts through personalized explanations, multilingual AI teaching, voice interaction, mock tests and learning progress tracking.

## 🌟 Key Features

### 1. AI Virtual Teacher
- Ask questions and receive AI-generated explanations.
- Get personalized help with difficult concepts.
- Interact with the AI teacher through text and voice.
- Multilingual teaching support, including Telugu, English, Hindi, Tamil and Kannada.

### 2. Personalized Learning
- Adapt explanations to the student's academic level.
- Support concept-based learning.
- Help students understand topics step by step.

### 3. Mock Tests
- Generate topic-based mock tests.
- Practice questions at different difficulty levels.
- Submit answers and review test performance.

### 4. My Learning
- Save important concepts.
- Access learning history.
- Continue learning previously explored topics.

### 5. Progress Tracking
- Monitor mock test performance.
- Review learning activity and progress.
- Encourage consistent learning.

### 6. Student Profile
- Maintain student academic information.
- Personalize the learning experience.

## 💡 Our Vision

To reduce learning gaps by helping students understand concepts according to their individual learning needs, academic levels and preferred languages.

## 🛠️ Technology Stack

**Frontend**
- React
- Vite
- JavaScript
- CSS

**Backend**
- Python
- FastAPI
- SQLAlchemy
- SQLite

**AI and Voice**
- Google Gemini API
- Gemini Text-to-Speech

## 📁 Project Structure

```text
Study_path/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   └── services/
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   ├── App.jsx
│   │   └── App.css
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore
└── README.md
```

## 🚀 Run Locally

### Prerequisites
- Python
- Node.js and npm
- Git
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/shaikaseefa/StudyPath.git
cd StudyPath
```

### 2. Configure the Backend

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment on Windows:

```powershell
.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file inside the backend folder:

```env
GEMINI_API_KEY=your_actual_api_key
```

Never upload your actual API key to GitHub.

Start the backend:

```bash
python -m uvicorn app.main:app --reload
```

Backend API: `http://127.0.0.1:8000`

API documentation: `http://127.0.0.1:8000/docs`

### 3. Configure the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL displayed by Vite, usually:

`http://localhost:5173`

## 🌍 Social Impact

StudyPath aims to:
- Make personalized learning more accessible.
- Support students who prefer learning in Indian languages.
- Help students identify and overcome learning difficulties.
- Encourage concept understanding rather than memorization.
- Support independent and continuous learning.

## 🔮 Future Improvements

- More natural regional Indian-language voice interaction.
- Adaptive teaching based on student understanding.
- Short, level-appropriate educational videos and animations.
- More intelligent concept-specific assessments.
- Improved learning recommendations and analytics.

## 👩‍💻 Project

**Project Name:** StudyPath  
**Category:** Artificial Intelligence / EdTech  
**GitHub:** https://github.com/shaikaseefa/StudyPath

---

*StudyPath is an evolving educational technology project. Features and capabilities will continue to improve through development and testing.*