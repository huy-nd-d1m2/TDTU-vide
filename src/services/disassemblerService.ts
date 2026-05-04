export interface DisassemblyResult {
    assembly: string;
}

export async function disassembleChunk(
    hex: string, 
    architecture: string, 
    baseAddress: number = 0
): Promise<DisassemblyResult> {
    try {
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
            const errorText = await response.text();
            throw new Error(`Backend Error: ${response.status} - ${errorText}`);
        }

        return await response.json();
    } catch (error) {
        console.error("Disassembly failed:", error);
        throw error;
    }
}
