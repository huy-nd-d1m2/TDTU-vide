Set-Location -Path backend
if (-not (Test-Path venv)) {
    if (Test-Path "C:\Users\duynh\AppData\Local\Programs\Python\Python313\python.exe") {
        & "C:\Users\duynh\AppData\Local\Programs\Python\Python313\python.exe" -m venv venv
    } else {
        python -m venv venv
    }
}
if (Test-Path ".\venv\Scripts\activate.ps1") {
    .\venv\Scripts\activate.ps1
} elseif (Test-Path ".\venv\bin\Activate.ps1") {
    .\venv\bin\Activate.ps1
}
pip install "setuptools<70.0.0"
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
