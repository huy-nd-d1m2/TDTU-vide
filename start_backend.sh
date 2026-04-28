#!/bin/bash

echo "Starting Backend Setup for WSL (Ubuntu)..."

# Di chuyển vào thư mục backend
cd backend || exit

# Kiểm tra xem venv đã tồn tại chưa, nếu chưa thì tạo
if [ ! -d "venv_wsl" ]; then
    echo "Creating Python Virtual Environment (venv_wsl)..."
    python3 -m venv venv_wsl
fi

# Kích hoạt venv
echo "Activating Virtual Environment..."
source venv_wsl/bin/activate

# Cài đặt thư viện
echo "Installing Dependencies..."
pip install -r requirements.txt

# Chạy server
echo "Starting FastAPI Server..."
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
