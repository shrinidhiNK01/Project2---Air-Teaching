@echo off
echo =========================================
echo Setting up FastAPI Backend
echo =========================================
cd backend
if not exist venv (
    python -m venv venv
)
call venv\Scripts\activate.bat
pip install -r requirements.txt
start cmd /k "title FastAPI Backend && python -m uvicorn main:app --reload --port 8000"
cd ..

echo =========================================
echo Setting up Next.js Frontend
echo =========================================
cd frontend
call npm install
start cmd /k "title NextJS Frontend && npm run dev"
cd ..

echo =========================================
echo Both servers are starting up!
echo Frontend is at http://localhost:3000
echo Backend is at http://localhost:8000
echo =========================================
