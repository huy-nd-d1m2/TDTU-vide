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
    try {
        const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                hexData: hex,
                architecture: architecture,
                type: type
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Backend Error: ${response.status} - ${errorText}`);
        }

        return await response.json();
    } catch (error) {
        console.error("AI Analysis failed:", error);
        throw error;
    }
}
