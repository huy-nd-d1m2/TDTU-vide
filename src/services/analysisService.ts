// Service for comprehensive file analysis
import { parseApiError } from './apiError';

export interface SectionAnalysis {
    name: string;
    type: string;
    address: string;
    offset: string;
    size: number;
    permissions: string;
    entropy: number;
}

export interface ImportEntry {
    name: string;
    type: string;
}

export interface NotableString {
    offset: number;
    value: string;
}

export interface SecurityFeatures {
    nx: boolean;
    pie: boolean;
    canary: boolean;
    relro: string;
    stripped: boolean;
    cfg?: boolean;
    safeseh?: boolean;
}

export interface FileAnalysisResult {
    // File metadata
    filename: string;
    fileSize: number;
    fileSizeHuman: string;
    md5: string;
    sha256: string;
    magicBytes: string;
    overallEntropy: number;
    packingStatus: string;

    // Format details
    format: string;
    architecture: string;
    bitClass: number;
    endianness: string;
    entryPoint: number;
    elfType?: string;
    peType?: string;

    // Parsed data
    sections: SectionAnalysis[];
    security: SecurityFeatures;
    imports: ImportEntry[];
    notableStrings: NotableString[];

    // AI
    aiSummary: string | null;
}

export async function runFileAnalysis(
    buffer: ArrayBuffer,
    filename: string,
    includeAiSummary: boolean = true
): Promise<FileAnalysisResult> {
    // Convert ArrayBuffer to base64
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 8192;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const base64Data = btoa(binary);

    const response = await fetch('/api/file-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            fileData: base64Data,
            filename,
            includeAiSummary,
        }),
    });

    if (!response.ok) {
        throw await parseApiError(response, 'File analysis request failed.', 'FILE_ANALYSIS_FAILED');
    }

    return await response.json();
}
