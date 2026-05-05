import type { StringInfo } from '../lib/binaryParser';

type WorkerRequest =
  | {
      id: number;
      type: 'extractStrings';
      buffer: ArrayBuffer;
      minLength?: number;
    }
  | {
      id: number;
      type: 'chunkToHex';
      buffer: ArrayBuffer;
    };

type WorkerResponse =
  | {
      id: number;
      type: 'extractStrings';
      strings: StringInfo[];
    }
  | {
      id: number;
      type: 'chunkToHex';
      hex: string;
      isAllZero: boolean;
    }
  | {
      id: number;
      error: string;
    };

function extractStrings(buffer: ArrayBuffer, minLength: number = 4): StringInfo[] {
  const bytes = new Uint8Array(buffer);
  const strings: StringInfo[] = [];
  let currentString = '';
  let currentOffset = -1;

  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i];
    if ((byte >= 32 && byte <= 126) || byte === 9) {
      if (currentString === '') {
        currentOffset = i;
      }
      currentString += String.fromCharCode(byte);
    } else {
      if (currentString.length >= minLength) {
        strings.push({
          offset: currentOffset,
          value: currentString,
          type: 'ASCII',
        });
      }
      currentString = '';
      currentOffset = -1;
    }
  }

  if (currentString.length >= minLength) {
    strings.push({
      offset: currentOffset,
      value: currentString,
      type: 'ASCII',
    });
  }

  return strings;
}

function chunkToHex(buffer: ArrayBuffer): { hex: string; isAllZero: boolean } {
  const bytes = new Uint8Array(buffer);
  const hex = Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  return {
    hex,
    isAllZero: bytes.every((byte) => byte === 0),
  };
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;

  try {
    if (request.type === 'extractStrings') {
      const response: WorkerResponse = {
        id: request.id,
        type: 'extractStrings',
        strings: extractStrings(request.buffer, request.minLength),
      };
      self.postMessage(response);
      return;
    }

    if (request.type === 'chunkToHex') {
      const { hex, isAllZero } = chunkToHex(request.buffer);
      const response: WorkerResponse = {
        id: request.id,
        type: 'chunkToHex',
        hex,
        isAllZero,
      };
      self.postMessage(response);
      return;
    }

  } catch (error) {
    self.postMessage({
      id: request.id,
      error: error instanceof Error ? error.message : 'Worker execution failed.',
    } satisfies WorkerResponse);
  }
};
