import os
import re
import json
from pathlib import Path
from google import genai
from google.genai import types
from dotenv import load_dotenv, set_key

# Build the absolute path to the .env file
env_path = Path(__file__).resolve().parent.parent.parent / ".env"

client = None
current_model = "gemini-1.5-flash"

def init_ai_service():
    global client, current_model
    load_dotenv(dotenv_path=env_path, override=True)
    api_key = os.getenv("GEMINI_API_KEY")
    current_model = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")

    if api_key:
        try:
            client = genai.Client(api_key=api_key)
            print(f"[AI] Gemini Client initialized with model: {current_model}")
        except Exception as e:
            print(f"[AI] Failed to initialize Gemini Client: {e}")
            client = None
    else:
        print("[AI] No GEMINI_API_KEY found. AI features disabled.")
        client = None

# Initialize on startup
init_ai_service()

def get_settings():
    load_dotenv(dotenv_path=env_path, override=True)
    return {
        "hasApiKey": bool(os.getenv("GEMINI_API_KEY")),
        "model": current_model,
    }

def update_settings(api_key: str | None, model: str):
    if api_key is not None and api_key.strip():
        set_key(str(env_path), "GEMINI_API_KEY", api_key.strip())
    set_key(str(env_path), "GEMINI_MODEL", model)
    init_ai_service()

def _extract_json(text: str) -> dict:
    """
    Robustly extract JSON from a Gemini response.
    Handles cases where the model wraps JSON in markdown code blocks.
    """
    # Try direct parse first
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # Try extracting from ```json ... ``` block
    match = re.search(r"```(?:json)?\s*([\s\S]+?)\s*```", text)
    if match:
        try:
            return json.loads(match.group(1))
        except json.JSONDecodeError:
            pass

    # Try to find the first {...} block
    match = re.search(r"\{[\s\S]+\}", text)
    if match:
        try:
            return json.loads(match.group(0))
        except json.JSONDecodeError:
            pass

    raise ValueError(f"Could not parse JSON from response: {text[:300]}")

def _generate(prompt: str, expect_json: bool = True) -> str:
    """
    Call Gemini API and return the response text.
    Tries current_model first, falls back to gemini-2.0-flash.
    """
    if not client:
        raise ValueError("Gemini Client is not initialized. Please add your API Key in Settings (⚙ icon).")

    config = types.GenerateContentConfig(
        response_mime_type="application/json" if expect_json else "text/plain"
    )

    # Try primary model
    try:
        response = client.models.generate_content(
            model=current_model,
            contents=prompt,
            config=config,
        )
        return response.text
    except Exception as primary_err:
        print(f"[AI] Primary model '{current_model}' failed: {primary_err}")
        # Fallback to gemini-2.0-flash if different from current
        fallback = "gemini-2.0-flash"
        if current_model == fallback:
            raise primary_err
        print(f"[AI] Falling back to {fallback}")
        response = client.models.generate_content(
            model=fallback,
            contents=prompt,
            config=config,
        )
        return response.text

def analyze_binary_chunk(hex_data: str, architecture: str, bin_type: str) -> dict:
    prompt = f"""You are a world-class reverse engineer and exploit researcher.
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

Return ONLY a valid JSON object with this exact structure (no markdown, no explanation):
{{
    "assembly": "string containing formatted assembly",
    "vulnerabilities": ["vulnerability 1", "vulnerability 2"],
    "summary": "overall summary",
    "functions": [{{"name": "func_name", "offset": "0x...", "description": "..."}}]
}}"""

    try:
        text = _generate(prompt, expect_json=True)
        return _extract_json(text)
    except Exception as e:
        print(f"[AI] Analysis failed: {e}")
        raise e

def decompile_binary_chunk(hex_data: str, architecture: str, bin_type: str) -> dict:
    prompt = f"""You are an expert reverse engineer and decompiler.
I am providing you with a hex dump of a portion of a binary file.
File Type: {bin_type}
Architecture: {architecture}

Hex Dump:
{hex_data}

Convert this machine code into readable C/C++ pseudo-code.
Focus on readability, identifying potential loops, conditionals, and function calls.

Return ONLY a valid JSON object (no markdown code blocks, no explanation):
{{
    "pseudocode": "string containing the full C/C++ pseudo-code"
}}"""

    try:
        text = _generate(prompt, expect_json=True)
        return _extract_json(text)
    except Exception as e:
        print(f"[AI] Decompilation failed: {e}")
        raise e

def handle_chat(message: str, history: list, context: dict = None) -> dict:
    formatted_history = []
    for msg in history:
        role = msg.get('role', 'user')
        # Gemini only accepts 'user' and 'model' roles
        if role not in ('user', 'model'):
            role = 'user'
        formatted_history.append(
            types.Content(
                role=role,
                parts=[types.Part(text=msg.get('content', ''))]
            )
        )

    system_prompt = "You are NOVA.AI Copilot, an expert reverse engineering assistant and exploit researcher. Be concise and practical."
    if context:
        system_prompt += f"\n\nCurrent binary context:\n{json.dumps(context, indent=2)}"

    # Add current user message
    formatted_history.append(
        types.Content(
            role="user",
            parts=[types.Part(text=message)]
        )
    )

    try:
        if not client:
            raise ValueError("Gemini Client is not initialized. Please add your API Key in Settings (⚙ icon).")

        config = types.GenerateContentConfig(
            system_instruction=system_prompt
        )

        # Try primary model
        try:
            response = client.models.generate_content(
                model=current_model,
                contents=formatted_history,
                config=config,
            )
        except Exception as primary_err:
            print(f"[AI] Chat primary model failed: {primary_err}")
            fallback = "gemini-1.5-flash"
            if current_model == fallback:
                raise primary_err
            response = client.models.generate_content(
                model=fallback,
                contents=formatted_history,
                config=config,
            )

        return {"reply": response.text}
    except Exception as e:
        print(f"[AI] Chat failed: {e}")
        raise e

def generate_file_summary(metadata: dict) -> str:
    """Generate an AI-powered CTF-oriented summary of the binary analysis."""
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
{chr(10).join(section_info) if section_info else 'None'}

**Imported Functions (first 50):**
{', '.join(import_names) if import_names else 'None detected'}

**Notable Strings (first 30):**
{chr(10).join(notable_vals) if notable_vals else 'None detected'}

Please provide:
1. **Overview** — What is this binary? What does it likely do?
2. **Attack Surface** — Based on security features and imports, what exploitation techniques are viable?
3. **Interesting Observations** — Any flags, backdoors, suspicious strings, crypto usage, or packing detected?
4. **Recommended Approach** — If this were a CTF challenge, what steps would you take?

Keep the response concise and use bullet points. No more than 300 words."""

    try:
        if not client:
            return "AI summary unavailable — API key not configured."

        try:
            response = client.models.generate_content(
                model=current_model,
                contents=prompt,
            )
        except Exception:
            response = client.models.generate_content(
                model="gemini-1.5-flash",
                contents=prompt,
            )
        return response.text
    except Exception as e:
        print(f"[AI] Summary failed: {e}")
        return f"AI summary unavailable: {str(e)}"
