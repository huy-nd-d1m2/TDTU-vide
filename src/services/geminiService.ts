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

export interface DecompileResult {
    pseudocode: string;
}

export async function decompileBinaryChunk(
    hex: string,
    architecture: string,
    type: string
): Promise<DecompileResult> {
    try {
        const response = await fetch('/api/decompile', {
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
        console.error("AI Decompile failed:", error);
        throw error;
    }
}

export interface ChatMessage {
    role: 'user' | 'model';
    content: string;
}

export async function sendChatMessage(
    message: string, 
    history: ChatMessage[], 
    context?: any
): Promise<{ reply: string }> {
    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message,
                history,
                context
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Backend Error: ${response.status} - ${errorText}`);
        }

        return await response.json();
    } catch (error) {
        console.error("Chat failed:", error);
        throw error;
    }
}

export interface AppSettings {
    apiKey: string;
    model: string;
}

export async function getSettings(): Promise<AppSettings> {
    try {
        const response = await fetch('/api/settings');
        if (!response.ok) throw new Error("Failed to fetch settings");
        return await response.json();
    } catch (error) {
        console.error("Failed to get settings:", error);
        throw error;
    }
}

export async function updateSettings(settings: AppSettings): Promise<{ success: boolean }> {
    try {
        const response = await fetch('/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(settings)
        });
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(errorText);
        }
        return await response.json();
    } catch (error) {
        console.error("Failed to save settings:", error);
        throw error;
    }
}
