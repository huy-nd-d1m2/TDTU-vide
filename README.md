<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# NOVA.RE - AI-Powered Reverse Engineering Platform

NOVA.RE is a modern web-based Reverse Engineering platform that combines traditional static analysis with the power of Google's Gemini AI to disassemble, analyze, and detect vulnerabilities in binary files.

## Project Architecture

This project is built using a Client-Server architecture:
- **Frontend**: React 19, Vite, Tailwind CSS v4, Framer Motion.
- **Backend**: Python 3.10+, FastAPI, Google GenAI SDK.

## Prerequisites

Before you begin, ensure you have the following installed:
1. **Node.js** (v18 or higher)
2. **Python** (v3.9 or higher)
3. **WSL (Ubuntu)** (Recommended for Windows users to avoid C++ build tool issues with Python libraries)

## Installation & Setup

### 1. Configure Environment Variables
Create a `.env` file in the root directory and add your Gemini API Key:
```env
GEMINI_API_KEY="your_api_key_here"
```

### 2. Start the Backend (FastAPI)
The backend is responsible for calling the AI API securely.

**For Linux/macOS/WSL Users:**
Open a terminal in the project root and run:
```bash
chmod +x start_backend.sh
./start_backend.sh
```
*This script automatically creates a virtual environment (`venv_wsl`), installs dependencies, and starts the server on port 8000.*

**For Windows (PowerShell) Users:**
If you must run it natively on Windows:
```powershell
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 3. Start the Frontend (React/Vite)
Open a *second* terminal in the project root:
```bash
npm install
npm run dev
```

The app will be available at `http://localhost:3002`. The frontend is configured to automatically proxy API requests to the backend.
