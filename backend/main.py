import base64
import binascii
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from services.ai_service import analyze_binary_chunk, handle_chat, get_settings, update_settings, decompile_binary_chunk, generate_file_summary
from services.disassembler import disassemble_hex
from services.binary_analyzer import analyze_file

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
    apiKey: Optional[str] = None
    model: str

class FileAnalysisRequest(BaseModel):
    fileData: str  # base64-encoded file content
    filename: str
    includeAiSummary: bool = True


def make_error(code: str, message: str, details: Any = None) -> Dict[str, Any]:
    return {
        "code": code,
        "message": message,
        "details": details,
    }


def raise_api_error(status_code: int, code: str, message: str, details: Any = None) -> None:
    raise HTTPException(
        status_code=status_code,
        detail=make_error(code=code, message=message, details=details),
    )


@app.exception_handler(RequestValidationError)
async def request_validation_exception_handler(_: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content=make_error(
            code="VALIDATION_ERROR",
            message="Invalid request payload.",
            details=exc.errors(),
        ),
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(_: Request, exc: HTTPException):
    detail = exc.detail
    if isinstance(detail, dict) and "code" in detail and "message" in detail:
        payload = make_error(
            code=detail["code"],
            message=detail["message"],
            details=detail.get("details"),
        )
    else:
        payload = make_error(
            code="HTTP_ERROR",
            message=str(detail) if detail else "Request failed.",
            details=None,
        )
    return JSONResponse(status_code=exc.status_code, content=payload)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content=make_error(
            code="INTERNAL_SERVER_ERROR",
            message="Unexpected server error.",
            details=str(exc),
        ),
    )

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
        raise_api_error(
            status_code=500,
            code="ANALYZE_FAILED",
            message="Failed to analyze binary chunk.",
            details=str(e),
        )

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
        raise_api_error(
            status_code=500,
            code="DECOMPILE_FAILED",
            message="Failed to decompile binary chunk.",
            details=str(e),
        )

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
        raise_api_error(
            status_code=500,
            code="DISASSEMBLE_FAILED",
            message="Failed to disassemble binary chunk.",
            details=str(e),
        )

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
        raise_api_error(
            status_code=500,
            code="CHAT_FAILED",
            message="Failed to generate chat response.",
            details=str(e),
        )

@app.post("/api/file-analysis")
def run_file_analysis(request: FileAnalysisRequest):
    try:
        file_bytes = base64.b64decode(request.fileData)
        
        # Run static analysis
        result = analyze_file(file_bytes, request.filename)
        
        # Optionally generate AI summary
        if request.includeAiSummary:
            try:
                result["aiSummary"] = generate_file_summary(result)
            except Exception as ai_err:
                print(f"AI summary generation failed: {ai_err}")
                result["aiSummary"] = "AI summary unavailable."
        else:
            result["aiSummary"] = None
        
        return result
    except binascii.Error as e:
        raise_api_error(
            status_code=400,
            code="INVALID_FILE_DATA",
            message="fileData must be valid base64.",
            details=str(e),
        )
    except Exception as e:
        raise_api_error(
            status_code=500,
            code="FILE_ANALYSIS_FAILED",
            message="Failed to analyze uploaded file.",
            details=str(e),
        )

@app.get("/api/settings")
def get_current_settings():
    return get_settings()

@app.post("/api/settings")
def save_settings(request: SettingsRequest):
    try:
        update_settings(request.apiKey, request.model)
        return {"success": True}
    except Exception as e:
        raise_api_error(
            status_code=500,
            code="SETTINGS_SAVE_FAILED",
            message="Failed to save settings.",
            details=str(e),
        )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
