from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from services.ai_service import analyze_binary_chunk, handle_chat, get_settings, update_settings, decompile_binary_chunk
from services.disassembler import disassemble_hex

app = FastAPI(title="NOVA.RE API", version="1.0.0")

# Allow requests from the Vite frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict this to the frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class AnalyzeRequest(BaseModel):
    hexData: str
    architecture: str
    type: str

class DisassembleRequest(BaseModel):
    hexData: str
    architecture: str
    baseAddress: int = 0

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    message: str
    history: List[ChatMessage]
    context: Optional[Dict[str, Any]] = None

class SettingsRequest(BaseModel):
    apiKey: str
    model: str

@app.get("/")
def read_root():
    return {"message": "NOVA.RE Backend API is running"}

@app.post("/api/analyze")
def analyze_chunk(request: AnalyzeRequest):
    try:
        result = analyze_binary_chunk(
            hex_data=request.hexData,
            architecture=request.architecture,
            bin_type=request.type
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/decompile")
def decompile_chunk(request: AnalyzeRequest):
    try:
        result = decompile_binary_chunk(
            hex_data=request.hexData,
            architecture=request.architecture,
            bin_type=request.type
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/disassemble")
def disassemble_chunk(request: DisassembleRequest):
    try:
        text = disassemble_hex(
            hex_data=request.hexData,
            architecture=request.architecture,
            base_address=request.baseAddress
        )
        return {"assembly": text}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/chat")
def chat_with_ai(request: ChatRequest):
    try:
        # Convert history from Pydantic objects to dicts for the service
        history_dicts = [{"role": msg.role, "content": msg.content} for msg in request.history]
        result = handle_chat(
            message=request.message,
            history=history_dicts,
            context=request.context
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/settings")
def get_current_settings():
    return get_settings()

@app.post("/api/settings")
def save_settings(request: SettingsRequest):
    try:
        update_settings(request.apiKey, request.model)
        return {"success": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
