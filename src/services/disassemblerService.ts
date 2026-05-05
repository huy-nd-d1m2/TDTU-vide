import { parseApiError } from './apiError';

export interface DisassemblyResult {
    assembly: string;
}

export async function disassembleChunk(
    hex: string, 
    architecture: string, 
    baseAddress: number = 0
): Promise<DisassemblyResult> {
    const response = await fetch('/api/disassemble', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            hexData: hex,
            architecture: architecture,
            baseAddress: baseAddress
        })
    });

    if (!response.ok) {
        throw await parseApiError(response, 'Disassembly request failed.', 'DISASSEMBLY_FAILED');
    }

    return await response.json();
}
