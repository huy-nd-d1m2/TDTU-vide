import os
import json
from google import genai
from dotenv import load_dotenv

load_dotenv(dotenv_path="../.env", override=True)
api_key = os.getenv("GEMINI_API_KEY")
client = genai.Client(api_key=api_key)

formatted_history = [
    {"role": "user", "parts": [{"text": "Hello"}]},
    {"role": "model", "parts": [{"text": "Hi there"}]}
]
message = "How are you?"
system_prompt = "You are a helpful assistant."

contents = formatted_history + [{"role": "user", "parts": [{"text": message}]}]

try:
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=contents,
        config={"system_instruction": system_prompt}
    )
    print("Response:", response.text)
except Exception as e:
    print("Error:", repr(e))
