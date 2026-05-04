@echo off
echo Starting NOVA.RE Backend Setup for Windows...

cd backend || exit /b

if not exist venv (
    echo Creating Python Virtual Environment (venv)...
    python -m venv venv
)

echo Activating Virtual Environment...
call venv\Scripts\activate.bat

echo Installing Dependencies...
pip install "setuptools<70.0.0"
pip install -r requirements.txt

echo Starting FastAPI Server...
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
