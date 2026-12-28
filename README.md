# Curio Café

Curio Café helps you make a realistic plan for the time you have. Tell it what
you want to do (one activity per line) and how much free time you have after
work or other commitments. The planner uses a local Ollama model; optional
video breaks come from the menu. Activities stay in the order you enter them
and long activities are divided into 50-minute focus sessions. The planner
adds five-minute reset breaks between sessions when time allows, then includes
a video only if its listed duration fits. Any remaining time is kept as a
flexible buffer.

## Run locally

### 1. Install and prepare Ollama

Install [Ollama](https://ollama.com/download), start it, then download the
default model:

```powershell
ollama pull llama3.2
```

The backend expects Ollama at `http://127.0.0.1:11434`. To use another model or
URL, set `OLLAMA_MODEL` or `OLLAMA_URL` in the backend terminal before starting
the API.

### 2. Start the backend

From the project root, create the virtual environment and install dependencies
if they are not already installed:

```powershell
python -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

Then run the API:

```powershell
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload
```

### 3. Start the frontend

In another terminal:

```powershell
npm install
npm run dev
```

The frontend uses `VITE_API_URL` from the local `.env` file. Set it to
`http://127.0.0.1:8000` if needed.

Plans and saved videos stay in browser local storage. Ollama activity estimates
and generated relative schedules are not sent to a hosted AI service.

The planner also accepts optional priority goals and fixed commitments. Priority
goals matching activity text are moved earlier in the plan; fixed commitments
are passed to Ollama as context for the estimate and summary.

## Checks

```powershell
npm run build
npm run lint
Push-Location backend
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
Pop-Location
```
