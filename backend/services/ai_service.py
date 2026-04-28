import os
import json
from pathlib import Path
from google import genai
from dotenv import load_dotenv

# Build the absolute path to the .env file (TDTU-vide/.env)
env_path = Path(__file__).resolve().parent.parent.parent / ".env"
load_dotenv(dotenv_path=env_path)

# Ensure the key was loaded
api_key = os.getenv("GEMINI_API_KEY")
if not api_key:
    raise ValueError(f"GEMINI_API_KEY not found! Please check if {env_path} exists.")

# Initialize Gemini Client
client = genai.Client(api_key=api_key)

def analyze_binary_chunk(hex_data: str, architecture: str, bin_type: str) -> dict:
    prompt = f"""
        You are a world-class reverse engineer and exploit researcher.
        I am providing you with a hex dump of a portion of a binary file.
        File Type: {bin_type}
        Architecture: {architecture}
        
        Hex Dump:
        {hex_data}
        
        Please perform the following:
        1. Disassemble this code. Return the assembly (instructions, offsets, opcodes).
        2. Identify possible functions and their purpose.
        3. Search for vulnerabilities (buffer overflows, format string bugs, logic flaws, insecure API usage).
        4. Provide a high-level summary of what this code does.
        
        Return the result in JSON format ONLY with the following structure:
        {{
            "assembly": "string containing formatted assembly",
            "vulnerabilities": ["vulnerability 1", "vulnerability 2"],
            "summary": "overall summary",
            "functions": [{{"name": "func_name", "offset": "0x...", "description": "..."}}]
        }}
    """

    try:
        response = client.models.generate_content(
            model="gemini-3.1-pro-preview",
            contents=prompt,
            config={
                "response_mime_type": "application/json",
            }
        )
        # Parse the JSON string returned by Gemini into a Python dictionary
        return json.loads(response.text)
    except Exception as e:
        print(f"AI Analysis failed: {e}")
        raise e
