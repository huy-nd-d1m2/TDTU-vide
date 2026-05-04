Set-Location -Path backend
if (-not (Test-Path venv)) {
    python -m venv venv
}
.\venv\Scripts\activate.ps1
pip install "setuptools<70.0.0"
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
