import os
import json
from pathlib import Path
from google import genai
from google.genai import types
from dotenv import load_dotenv, set_key

# Build the absolute path to the .env file (TDTU-vide/.env)
env_path = Path(__file__).resolve().parent.parent.parent / ".env"

client = None
current_model = "gemini-2.5-flash"

def init_ai_service():
    global client, current_model
    load_dotenv(dotenv_path=env_path, override=True)
    api_key = os.getenv("GEMINI_API_KEY")
    current_model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    
    if api_key:
        try:
            client = genai.Client(
                api_key=api_key,
                http_options=types.HttpOptions(api_version='v1beta')
            )
        except Exception as e:
            print(f"Failed to initialize Gemini Client: {e}")
            client = None
    else:
        client = None

# Initialize on startup
init_ai_service()

def get_settings():
    return {
        "hasApiKey": bool(os.getenv("GEMINI_API_KEY")),
        "model": current_model,
    }

def update_settings(api_key: str | None, model: str):
    if api_key is not None and api_key.strip():
        set_key(str(env_path), "GEMINI_API_KEY", api_key.strip())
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

def generate_file_summary(metadata: dict) -> str:
    """Generate an AI-powered CTF-oriented summary of the binary analysis."""
    # Build a concise context string from the metadata
    security = metadata.get("security", {})
    imports = metadata.get("imports", [])
    notable = metadata.get("notableStrings", [])
    sections = metadata.get("sections", [])
    
    import_names = [imp["name"] for imp in imports[:50]]
    notable_vals = [s["value"] for s in notable[:30]]
    section_info = [f"{s['name']} (entropy: {s['entropy']}, perms: {s['permissions']})" for s in sections[:20]]
    
    prompt = f"""You are an expert CTF player and reverse engineer. Analyze this binary metadata and provide a comprehensive, actionable overview.

**File:** {metadata.get('filename', 'unknown')} ({metadata.get('fileSizeHuman', '?')})
**Format:** {metadata.get('format', '?')} {metadata.get('bitClass', '?')}-bit {metadata.get('architecture', '?')}
**Entry Point:** 0x{metadata.get('entryPoint', 0):x}
**Overall Entropy:** {metadata.get('overallEntropy', 0)} — {metadata.get('packingStatus', '?')}
**Security:** NX={security.get('nx')}, PIE={security.get('pie')}, Canary={security.get('canary')}, RELRO={security.get('relro')}, Stripped={security.get('stripped')}

**Sections:**
{chr(10).join(section_info)}

**Imported Functions (first 50):**
{', '.join(import_names) if import_names else 'None detected'}

**Notable Strings (first 30):**
{chr(10).join(notable_vals) if notable_vals else 'None detected'}

Please provide:
1. **Overview** — What is this binary? What does it likely do?
2. **Attack Surface** — Based on security features and imports, what exploitation techniques are viable? (e.g., ROP, ret2libc, format string, buffer overflow)
3. **Interesting Observations** — Any flags, backdoors, suspicious strings, crypto usage, or packing detected?
4. **Recommended Approach** — If this were a CTF challenge, what steps would you take to solve it?

Keep the response concise and use bullet points. No more than 300 words."""

    try:
        if not client:
            return "AI summary unavailable — API key not configured."
        response = client.models.generate_content(
            model=current_model,
            contents=prompt,
        )
        return response.text
    except Exception as e:
        print(f"AI Summary failed: {e}")
        return f"AI summary unavailable: {str(e)}"
