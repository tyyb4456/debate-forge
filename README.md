# DebateAI — AI Debate Training Platform

An AI-powered debate training app: a FastAPI + LangGraph backend that runs multi-agent debates, and a React + Vite frontend that chats with them in real time, shows live agent insights, and tracks your argument-strength growth.

## ✨ Features

- **Multi-Agent AI Pipeline** — Moderator, Argument Analyzer, Researcher, Socratic Questioner, Devil's Advocate, and Growth Tracker agents working in concert
- **Real-Time Streaming** — SSE (Server-Sent Events) streams AI tokens plus per-agent insights (status, `agent_output` events)
- **Growth Tracking** — Tracks argument strength, fallacy detection, skill level, and progression across sessions
- **Session History** — Resume previous debates, view past turns, and review performance breakdowns
- **Adaptive Difficulty** — Casual, Standard, and Expert modes that adjust the AI challenge level
- **Profile & Achievements** — Skill level, skill trend, preferred difficulty, and earned badges on the Profile page
- **PostgreSQL Persistence** — All sessions, turns, fallacies, and user stats are stored in a relational database

## 🏗️ Project Structure

```
.
├── backend/                          # FastAPI + LangGraph backend
│   ├── app/
│   │   ├── main.py                   # FastAPI app + routers
│   │   ├── api/
│   │   │   ├── schemas.py
│   │   │   └── routes/
│   │   │       ├── debate.py         # POST /start, /message, /end
│   │   │       ├── streaming.py      # SSE endpoints
│   │   │       ├── history.py        # user profile/history endpoints
│   │   │       └── health.py         # GET /health
│   │   ├── config/
│   │   │   ├── settings.py           # Pydantic settings (env vars)
│   │   │   └── database.py           # Async engine + session factory
│   │   ├── graph/
│   │   │   ├── graph_builder.py      # LangGraph StateGraph
│   │   │   ├── state.py
│   │   │   ├── llm.py                # xKiro LLM factory
│   │   │   └── nodes/
│   │   │       ├── moderator_agent.py
│   │   │       ├── argument_analyzer_agent.py
│   │   │       ├── research_agent.py
│   │   │       ├── socratic_questioner_agent.py
│   │   │   ├── growth_tracker_agent.py
│   │   │   ├── devils_advocate_agent.py
│   │   ├── database/models.py        # SQLAlchemy ORM models
│   │   ├── services/debate_service.py
│   │   └── utils/logger.py
│   ├── requirements.txt
│   ├── pyproject.toml
│   └── uv.lock
│
├── frontend/                         # React + Vite frontend
│   ├── index.html                    # <title>DebateAI: will your argument hold up?</title>
│   ├── vite.config.js
│   ├── eslint.config.js
│   ├── package.json
│   ├── public/favicon.svg
│   └── src/
│       ├── App.jsx                   # Routes: /, /debate/:sessionId, /profile
│       ├── main.jsx, index.css
│       ├── pages/
│       │   ├── Landing.jsx
│       │   ├── Debate.jsx
│       │   └── Profile.jsx
│       ├── components/
│       │   ├── TurnInsights.jsx     # what each specialist found on a turn
│       │   ├── DebateList.jsx, Dialog.jsx, Logo.jsx, ScoreBars.jsx
│       │   ├── MarkdownMessage.jsx
│       │   ├── PreviousDebatesSidebar.jsx
│       │   └── NameSetupModal.jsx
│       ├── specialists.js            # names and colours of the four agents
│       ├── three/                    # 3D scenes, loaded on demand
│       │   ├── stage.js              # renderer, lights, painted blocks
│       │   ├── TowerScene.js         # landing: physics tower
│       │   ├── TurnStack.js          # debate: one block per turn, sized by score
│       │   ├── Skyline.js            # profile: one tower per finished debate
│       │   └── SceneCanvas.jsx       # React wrapper
│       └── services/
│           ├── insights.js
│           ├── api.js
│           └── debateService.js
│
├── docker-compose.yml                # PostgreSQL container (debate_ai_db)
├── README.md
└── .gitignore
```

## 🛠️ Tech Stack

### Backend
| Layer | Technology |
|---|---|
| Framework | FastAPI |
| AI Orchestration | LangGraph + LangChain |
| LLM | LangChain chat models via the xKiro OpenAI-compatible gateway (`backend/app/graph/llm.py`) |
| Database | PostgreSQL (async via SQLAlchemy + asyncpg) |
| Streaming | SSE via `sse-starlette` |
| Config | Pydantic Settings (`backend/.env`) |

### Frontend
| Layer | Technology |
|---|---|
| Framework | React 19 + Vite 7 |
| Routing | React Router v7 |
| Styling | Tailwind CSS v4 |
| 3D | three.js, with cannon-es physics on the landing page |
| Animations | Framer Motion |
| HTTP Client | Fetch API |
| Icons | Lucide React |

## 🚀 Quick Start

### 1. Backend

```bash
cd backend

# Create and activate a virtual environment
python -m venv venv
# Windows: venv\Scripts\activate
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

Create `backend/.env` (see the [Environment Variables](#environment-variables) table):

```env
APP_NAME=Debate AI System
ENVIRONMENT=development
DEBUG=True
DATABASE_URL=postgresql+asyncpg://your_user:your_password@localhost:5432/debate_ai
XKIRO_API_KEY=your_xkiro_api_key_here
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
SECRET_KEY=your-secret-key-change-in-production
```

Run the backend:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

API docs: [http://localhost:8000/docs](http://localhost:8000/docs)

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

The app will be available at: [http://localhost:5173](http://localhost:5173)

### 3. PostgreSQL with Docker

From the repo root:

```bash
docker compose up -d postgres
```

## 🔧 Agent Architecture

The backend uses a **LangGraph StateGraph** where each node is a specialized AI agent. The **Moderator** is the entry point and routes to other agents based on the user's input.

```
User Input
    │
    ▼
Moderator ──────────────────────────────────────────┐
    │                                               │
    ├──► Argument Analyzer  ──────────────────────►│
    │                                               │
    ├──► Researcher  ────────────────────────────►│
    │                                               │
    ├──► Socratic Questioner ────────────────────►│
    │                                               │
    ├──► Devil's Advocate  ──────────────────────►│
    │                                               │
    └──► Growth Tracker  ──────────────────────► END
```

| Agent | Role |
|---|---|
| **Moderator** | Analyzes user input, decides routing, generates the final AI response |
| **Argument Analyzer** | Extracts claims, detects fallacies, scores argument strength |
| **Researcher** | Provides relevant facts, evidence, and data to enrich the debate |
| **Socratic Questioner** | Generates probing questions to deepen the user's thinking |
| **Devil's Advocate** | Constructs strong counter-arguments against the user's position |
| **Growth Tracker** | Tracks performance over time; generates a full feedback report at debate end |

## 📡 API Endpoints

### Debate
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/debate/start` | Start a new debate session |
| `POST` | `/api/debate/message` | Send a message (non-streaming) |
| `POST` | `/api/debate/end` | Explicitly end a debate |
| `GET` | `/api/debate/stream/{session_id}?user_input=...` | Stream AI response via SSE (token + `agent_output` + `status` events) |
| `GET` | `/api/debate/stream-health` | Streaming health check |

### User History
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/user/{user_id}/profile` | Full profile payload (stats, achievements, growth trajectory) |
| `PATCH` | `/api/user/{user_id}/update` | Update username/email |
| `GET` | `/api/user/{user_id}/history` | List recent debates for the sidebar/history tab |
| `GET` | `/api/user/debate/{session_id}/turns` | Get all saved turns for a session |

### Health
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Health check (verifies database connection) |
| `GET` | `/` | Root endpoint — returns API version info |

## 🖥️ Frontend Pages

### Landing (`/`)
- Enter a debate topic and select difficulty (Casual / Standard / Expert)
- Access previous debates via a slide-out sidebar
- Animated hero section with a clean, editorial design

### Debate (`/debate/:sessionId`)
- Real-time chat interface with streaming AI responses
- **AI Insights Panel** — Live accordion panels showing what each agent found:
  - Argument Analyzer (claims, fallacies, strength score)
  - Researcher (evidence and facts)
  - Socratic Questioner (probing questions)
  - Devil's Advocate (counter-arguments)
- End debate to receive a full growth report with skill progression

### Profile (`/profile`)
- User stats (total debates, completed debates, argument strength, performance breakdown)
- Skill level and skill trend
- Achievements list
- Preferred difficulty and recent debates

## ⚙️ Environment Variables

| Variable | Description | Default |
|---|---|---|
| `APP_NAME` | App name | `Debate AI System` |
| `DATABASE_URL` | PostgreSQL async connection string | `postgresql+asyncpg://user:pass@localhost:5432/debate_ai` |
| `XKIRO_API_KEY` | API key for the xKiro OpenAI-compatible LLM gateway (required for the chat model) | — |
| `XKIRO_BASE_URL` | xKiro base URL | `https://api.xkiro.com/v1` |
| `XKIRO_MODEL` | xKiro model id | `mistralai/mistral-large-2512` |
| `ANTHROPIC_API_KEY` | Anthropic API key setting (see `backend/app/graph/llm.py`) | — |
| `CORS_ORIGINS` | Comma-separated list of allowed origins | `http://localhost:3000,http://localhost:5173,http://localhost:5174` |
| `ENVIRONMENT` | `development` or `production` | `development` |
| `DEBUG` | Enable SQLAlchemy query logging | `True` |
| `LOG_LEVEL` | Logging level | `INFO` |
| `SECRET_KEY` | JWT secret key (optional) | `your-secret-key-change-in-production` |

## 📦 Building for Production

### Backend
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

### Frontend
```bash
cd frontend
npm run build
```

The built assets land in `frontend/dist/` (already present in the repo).

## 🔄 Development Notes

- Backend code style follows the layout documented above; run tests with your preferred tooling (`pytest`, if added).
- Frontend: run `npm run lint` (ESLint) and `npm run build` to type-check/verify before committing.
- The backend uses an async LangGraph workflow with an in-memory checkpointer; Postgres is the source of truth for persisted history (`debate_sessions`, `turns`, `fallacies`, `users`, `achievements`).
