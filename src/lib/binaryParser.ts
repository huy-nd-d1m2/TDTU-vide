/**
 * Simple parser for ELF and PE headers
 */

export interface BinaryInfo {
  type: 'ELF' | 'PE' | 'MACH-O' | 'UNKNOWN';
  architecture: string;
  endianness: 'LE' | 'BE';
  entryPoint: number;
  sections: { name: string; offset: number; size: number; addr: number }[];
}

export interface StringInfo {
  offset: number;
  value: string;
  type: 'ASCII';
}

export function parseBinaryHeader(buffer: ArrayBuffer): BinaryInfo {
  const view = new DataView(buffer);
  const info: BinaryInfo = {
    type: 'UNKNOWN',
    architecture: 'UNKNOWN',
    endianness: 'LE',
    entryPoint: 0,
    sections: []
  };

  if (buffer.byteLength < 4) return info;

  // Check ELF Magic: 7F 45 4C 46
  if (view.getUint32(0) === 0x7f454c46) {
    info.type = 'ELF';
    const is64 = view.getUint8(4) === 2;
    info.endianness = view.getUint8(5) === 1 ? 'LE' : 'BE';
    const le = info.endianness === 'LE';
    
    const machine = view.getUint16(0x12, le);
    info.architecture = getElfMachine(machine);
    
    if (is64) {
      info.entryPoint = Number(view.getBigUint64(0x18, le));
    } else {
      info.entryPoint = view.getUint32(0x18, le);
    }
    
    // Simple section parsing (approximation)
    const shoff = is64 ? Number(view.getBigUint64(0x28, le)) : view.getUint32(0x20, le);
    const shentsize = view.getUint16(is64 ? 0x3a : 0x2e, le);
    const shnum = view.getUint16(is64 ? 0x3c : 0x30, le);
    const shstrndx = view.getUint16(is64 ? 0x3e : 0x32, le);
    
    // We'd need more logic to resolve names, but let's just grab the sections
    for (let i = 0; i < shnum; i++) {
        const offset = shoff + i * shentsize;
        if (offset + shentsize > buffer.byteLength) break;
        
        info.sections.push({
            name: `Section ${i}`,
            offset: is64 ? Number(view.getBigUint64(offset + 0x18, le)) : view.getUint32(offset + 0x10, le),
            size: is64 ? Number(view.getBigUint64(offset + 0x20, le)) : view.getUint32(offset + 0x14, le),
            addr: is64 ? Number(view.getBigUint64(offset + 0x10, le)) : view.getUint32(offset + 0x0c, le),
        });
    }
  } 
  // Check PE Magic: MZ (4D 5A)
  else if (view.getUint16(0) === 0x4d5a) {
    info.type = 'PE';
    const e_lfanew = view.getUint32(0x3c, true);
    if (e_lfanew + 4 < buffer.byteLength && view.getUint32(e_lfanew, true) === 0x00004550) { // PE\0\0
        const machine = view.getUint16(e_lfanew + 4, true);
        info.architecture = getPeMachine(machine);
        info.entryPoint = view.getUint32(e_lfanew + 0x28, true); // AddressOfEntryPoint
        
        const numSections = view.getUint16(e_lfanew + 6, true);
        const sizeOfOptionalHeader = view.getUint16(e_lfanew + 0x14, true);
        const sectionHeaderStart = e_lfanew + 0x18 + sizeOfOptionalHeader;
        
        for (let i = 0; i < numSections; i++) {
            const offset = sectionHeaderStart + i * 40;
            if (offset + 40 > buffer.byteLength) break;
            
            // Name is 8 bytes
            let name = "";
            for (let j = 0; j < 8; j++) {
                const char = view.getUint8(offset + j);
                if (char === 0) break;
                name += String.fromCharCode(char);
            }
            
            info.sections.push({
                name,
                offset: view.getUint32(offset + 20, true), // PointerToRawData
                size: view.getUint32(offset + 16, true),   // SizeOfRawData
                addr: view.getUint32(offset + 12, true),   // VirtualAddress
            });
        }
    }
  }

  return info;
}

function getElfMachine(m: number): string {
    switch(m) {
        case 0x03: return 'x86';
        case 0x3e: return 'x86_64';
        case 0x28: return 'ARM';
        case 0xb7: return 'AArch64';
        case 0x08: return 'MIPS';
        default: return `Unknown (0x${m.toString(16)})`;
    }
}

function getPeMachine(m: number): string {
    switch(m) {
        case 0x014c: return 'x86';
        case 0x8664: return 'x64';
        case 0x01c0: return 'ARM';
        case 0xaa64: return 'ARM64';
        default: return `Unknown (0x${m.toString(16)})`;
    }
}

/**
 * Extracts printable ASCII strings from the binary buffer
 * @param buffer The binary data
 * @param minLength Minimum length of the string to extract (default: 4)
 * @returns Array of found strings with their offsets
 */
export function extractStrings(buffer: ArrayBuffer, minLength: number = 4): StringInfo[] {
  const bytes = new Uint8Array(buffer);
  const strings: StringInfo[] = [];
  let currentString = "";
  let currentOffset = -1;

  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i];
    
    // Printable ASCII range (32 to 126) + Tab (9) + Newline (10, 13)
    if ((byte >= 32 && byte <= 126) || byte === 9) {
      if (currentString === "") {
        currentOffset = i;
      }
      currentString += String.fromCharCode(byte);
    } else {
      if (currentString.length >= minLength) {
        strings.push({
          offset: currentOffset,
          value: currentString,
          type: 'ASCII'
        });
      }
      currentString = "";
      currentOffset = -1;
    }
  }

  // Check the last string if the file ended with printable characters
  if (currentString.length >= minLength) {
    strings.push({
      offset: currentOffset,
      value: currentString,
      type: 'ASCII'
    });
  }

  return strings;
}
