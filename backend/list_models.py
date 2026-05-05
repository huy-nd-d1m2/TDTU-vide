from google import genai
import os
from dotenv import load_dotenv
from pathlib import Path

# Build the absolute path to the .env file
env_path = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=env_path)

api_key = os.getenv("GEMINI_API_KEY")
if not api_key:
    print("Error: No API Key found in .env")
    exit(1)

try:
    client = genai.Client(api_key=api_key)
    print("Available Models:")
    for m in client.models.list():
        print(f"- {m.name}")
except Exception as e:
    print(f"Failed to list models: {e}")
