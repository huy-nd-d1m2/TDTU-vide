from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from services.ai_service import analyze_binary_chunk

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

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
