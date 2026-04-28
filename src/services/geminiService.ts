import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface AnalysisResult {
    assembly: string;
    vulnerabilities: string[];
    summary: string;
    functions: { name: string; offset: string; description: string }[];
}

export async function analyzeBinaryChunk(
    hex: string, 
    architecture: string, 
    type: string
): Promise<AnalysisResult> {
    const prompt = `
        You are a world-class reverse engineer and exploit researcher.
        I am providing you with a hex dump of a portion of a binary file.
        File Type: ${type}
        Architecture: ${architecture}
        
        Hex Dump:
        ${hex}
        
        Please perform the following:
        1. Disassemble this code. Return the assembly (instructions, offsets, opcodes).
        2. Identify possible functions and their purpose.
        3. Search for vulnerabilities (buffer overflows, format string bugs, logic flaws, insecure API usage).
        4. Provide a high-level summary of what this code does.
        
        Return the result in JSON format ONLY with the following structure:
        {
            "assembly": "string containing formatted assembly",
            "vulnerabilities": ["vulnerability 1", "vulnerability 2"],
            "summary": "overall summary",
            "functions": [{"name": "func_name", "offset": "0x...", "description": "..."}]
        }
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-3.1-pro-preview",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
            }
        });

        return JSON.parse(response.text || "{}");
    } catch (error) {
        console.error("AI Analysis failed:", error);
        throw error;
    }
}
