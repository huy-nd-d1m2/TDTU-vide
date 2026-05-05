import os
import json
from pathlib import Path
from google import genai
from dotenv import load_dotenv, set_key

# Build the absolute path to the .env file (TDTU-vide/.env)
env_path = Path(__file__).resolve().parent.parent.parent / ".env"

client = None
current_model = "gemini-flash-latest"

def init_ai_service():
    global client, current_model
    load_dotenv(dotenv_path=env_path, override=True)
    api_key = os.getenv("GEMINI_API_KEY")
    current_model = os.getenv("GEMINI_MODEL", "gemini-flash-latest")
    
    if api_key:
        client = genai.Client(api_key=api_key)
    else:
        client = None

# Initialize on startup
init_ai_service()

def get_settings():
    return {
        "apiKey": os.getenv("GEMINI_API_KEY", ""),
        "model": current_model
    }

def update_settings(api_key: str, model: str):
    set_key(str(env_path), "GEMINI_API_KEY", api_key)
    set_key(str(env_path), "GEMINI_MODEL", model)
    init_ai_service()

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
        if not client:
            raise ValueError("Gemini Client is not initialized. Please check your API Key in settings.")
            
        response = client.models.generate_content(
            model=current_model,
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

def decompile_binary_chunk(hex_data: str, architecture: str, bin_type: str) -> dict:
    prompt = f"""
        You are an expert reverse engineer and decompiler.
        I am providing you with a hex dump of a portion of a binary file.
        File Type: {bin_type}
        Architecture: {architecture}
        
        Hex Dump:
        {hex_data}
        
        Please convert this machine code into readable C/C++ pseudo-code. 
        Focus on readability, identifying potential loops, conditionals, and function calls.
        Do not wrap the response in markdown code blocks, just return a JSON object.
        
        Return the result in JSON format ONLY with the following structure:
        {{
            "pseudocode": "string containing the C/C++ pseudo-code"
        }}
    """

    try:
        if not client:
            raise ValueError("Gemini Client is not initialized. Please check your API Key in settings.")
            
        response = client.models.generate_content(
            model=current_model,
            contents=prompt,
            config={
                "response_mime_type": "application/json",
            }
        )
        return json.loads(response.text)
    except Exception as e:
        print(f"AI Decompilation failed: {e}")
        raise e

def handle_chat(message: str, history: list, context: dict = None) -> dict:
    formatted_history = []
    for msg in history:
        # The frontend uses 'user' and 'model' for roles, which matches Gemini
        formatted_history.append({
            "role": msg['role'],
            "parts": [{"text": msg['content']}]
        })
    
    system_prompt = "You are NOVA.AI Copilot, an expert reverse engineering assistant and exploit researcher."
    if context:
        system_prompt += f"\n\nContext regarding the current binary/analysis:\n{json.dumps(context)}"
        
    contents = formatted_history + [{"role": "user", "parts": [{"text": message}]}]
    
    try:
        if not client:
            raise ValueError("Gemini Client is not initialized. Please check your API Key in settings.")
            
        response = client.models.generate_content(
            model=current_model,
            contents=contents,
            config={"system_instruction": system_prompt}
        )
        return {"reply": response.text}
    except Exception as e:
        print(f"AI Chat failed: {e}")
        raise e

