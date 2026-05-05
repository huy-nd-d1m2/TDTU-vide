import { parseApiError } from './apiError';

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
        throw await parseApiError(response, 'AI analysis request failed.', 'ANALYZE_FAILED');
    }

    return await response.json();
}

export interface DecompileResult {
    pseudocode: string;
}

export async function decompileBinaryChunk(
    hex: string,
    architecture: string,
    type: string
): Promise<DecompileResult> {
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
        throw await parseApiError(response, 'AI decompile request failed.', 'DECOMPILE_FAILED');
    }

    return await response.json();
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
        throw await parseApiError(response, 'Chat request failed.', 'CHAT_FAILED');
    }

    return await response.json();
}

export interface AppSettings {
    model: string;
    hasApiKey: boolean;
}

export interface UpdateSettingsPayload {
    model: string;
    apiKey?: string;
}

export async function getSettings(): Promise<AppSettings> {
    const response = await fetch('/api/settings');
    if (!response.ok) {
        throw await parseApiError(response, 'Failed to fetch settings.', 'SETTINGS_FETCH_FAILED');
    }
    return await response.json();
}

export async function updateSettings(settings: UpdateSettingsPayload): Promise<{ success: boolean }> {
    const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
    });
    if (!response.ok) {
        throw await parseApiError(response, 'Failed to save settings.', 'SETTINGS_SAVE_FAILED');
    }
    return await response.json();
}
