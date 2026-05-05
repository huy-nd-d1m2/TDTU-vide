"""
binary_analyzer.py — Comprehensive static analysis for ELF & PE binaries.
Pure Python implementation, no external CLI tools required.
"""
import hashlib
import math
import struct
from typing import List, Dict, Any, Optional

# ─── Entropy ────────────────────────────────────────────────────────────────
def _calc_entropy(data: bytes) -> float:
    """Calculate Shannon entropy of a byte sequence (0.0 – 8.0)."""
    if not data:
        return 0.0
    freq = [0] * 256
    for b in data:
        freq[b] += 1
    length = len(data)
    entropy = 0.0
    for count in freq:
        if count:
            p = count / length
            entropy -= p * math.log2(p)
    return round(entropy, 4)


# ─── String extraction (interesting only) ───────────────────────────────────
_INTERESTING_PATTERNS = [
    "flag{", "ctf{", "HTB{", "picoCTF{", "TDTU{",          # CTF flags
    "http://", "https://", "ftp://",                         # URLs
    "/bin/", "/etc/", "/tmp/", "/dev/",                      # Unix paths
    "C:\\", "\\\\",                                            # Win paths
    "%s", "%x", "%n", "%d", "%p",                            # format strings
    "password", "passwd", "secret", "token", "key",          # credentials
    "admin", "root", "login", "shell", "exec",
    "system", "popen", "gets", "strcpy", "strcat", "sprintf",# dangerous funcs
    "malloc", "free", "mmap", "mprotect",                    # memory
    "/bin/sh", "/bin/bash",                                   # shells
    "AES", "RSA", "SHA", "MD5", "base64", "xor",            # crypto
    ".dll", ".so", ".dylib",                                  # libraries
    "socket", "connect", "bind", "listen", "recv", "send",   # network
]

def _extract_notable_strings(data: bytes, min_len: int = 4, max_results: int = 80) -> List[Dict[str, Any]]:
    """Extract printable ASCII strings and rank them by 'interestingness'."""
    strings = []
    current = []
    start = 0
    for i, b in enumerate(data):
        if 32 <= b <= 126 or b == 9:
            if not current:
                start = i
            current.append(chr(b))
        else:
            if len(current) >= min_len:
                s = "".join(current)
                strings.append({"offset": start, "value": s})
            current = []
    if len(current) >= min_len:
        strings.append({"offset": start, "value": "".join(current)})

    # Score strings by how interesting they are
    def score(s: str) -> int:
        sc = 0
        lower = s.lower()
        for pat in _INTERESTING_PATTERNS:
            if pat.lower() in lower:
                sc += 10
        if len(s) > 50:
            sc += 2    # long strings are often interesting
        if any(c in s for c in ['%', '/', '\\']):
            sc += 3
        return sc

    scored = [(score(e["value"]), e) for e in strings]
    scored.sort(key=lambda x: -x[0])
    # Take top interesting + some random long ones
    return [e for _, e in scored[:max_results]]


# ─── ELF Parsing ────────────────────────────────────────────────────────────

def _parse_elf(data: bytes) -> Dict[str, Any]:
    """Deep-parse an ELF binary."""
    result: Dict[str, Any] = {}

    is64 = data[4] == 2
    le = data[5] == 1
    endian = '<' if le else '>'
    result["bitClass"] = 64 if is64 else 32
    result["endianness"] = "Little Endian" if le else "Big Endian"

    # Machine type
    machine = struct.unpack_from(f"{endian}H", data, 0x12)[0]
    machine_map = {0x03: 'x86', 0x3e: 'x86_64', 0x28: 'ARM', 0xb7: 'AArch64', 0x08: 'MIPS', 0xf3: 'RISC-V'}
    result["architecture"] = machine_map.get(machine, f"Unknown (0x{machine:x})")

    # ELF type
    elf_type = struct.unpack_from(f"{endian}H", data, 0x10)[0]
    type_map = {1: 'Relocatable', 2: 'Executable', 3: 'Shared Object (PIE/Library)', 4: 'Core Dump'}
    result["elfType"] = type_map.get(elf_type, f"Unknown ({elf_type})")

    # Entry point
    if is64:
        result["entryPoint"] = struct.unpack_from(f"{endian}Q", data, 0x18)[0]
        phoff = struct.unpack_from(f"{endian}Q", data, 0x20)[0]
        shoff = struct.unpack_from(f"{endian}Q", data, 0x28)[0]
    else:
        result["entryPoint"] = struct.unpack_from(f"{endian}I", data, 0x18)[0]
        phoff = struct.unpack_from(f"{endian}I", data, 0x1c)[0]
        shoff = struct.unpack_from(f"{endian}I", data, 0x20)[0]

    phentsize = struct.unpack_from(f"{endian}H", data, 0x36 if is64 else 0x2a)[0]
    phnum = struct.unpack_from(f"{endian}H", data, 0x38 if is64 else 0x2c)[0]
    shentsize = struct.unpack_from(f"{endian}H", data, 0x3a if is64 else 0x2e)[0]
    shnum = struct.unpack_from(f"{endian}H", data, 0x3c if is64 else 0x30)[0]
    shstrndx = struct.unpack_from(f"{endian}H", data, 0x3e if is64 else 0x32)[0]

    # ── Section names ──
    section_names: Dict[int, str] = {}
    if shstrndx < shnum and shoff + shstrndx * shentsize + shentsize <= len(data):
        str_sh_offset = shoff + shstrndx * shentsize
        if is64:
            strtab_off = struct.unpack_from(f"{endian}Q", data, str_sh_offset + 0x18)[0]
            strtab_size = struct.unpack_from(f"{endian}Q", data, str_sh_offset + 0x20)[0]
        else:
            strtab_off = struct.unpack_from(f"{endian}I", data, str_sh_offset + 0x10)[0]
            strtab_size = struct.unpack_from(f"{endian}I", data, str_sh_offset + 0x14)[0]

        if strtab_off + strtab_size <= len(data):
            strtab = data[strtab_off:strtab_off + strtab_size]
        else:
            strtab = b""
    else:
        strtab = b""

    def _get_str(idx: int) -> str:
        if not strtab or idx >= len(strtab):
            return ""
        end = strtab.index(0, idx) if 0 in strtab[idx:] else len(strtab)
        return strtab[idx:end].decode('ascii', errors='replace')

    # ── Sections ──
    sections = []
    for i in range(shnum):
        off = shoff + i * shentsize
        if off + shentsize > len(data):
            break
        name_idx = struct.unpack_from(f"{endian}I", data, off)[0]
        sh_type = struct.unpack_from(f"{endian}I", data, off + 0x04)[0]
        if is64:
            sh_flags = struct.unpack_from(f"{endian}Q", data, off + 0x08)[0]
            sh_addr = struct.unpack_from(f"{endian}Q", data, off + 0x10)[0]
            sh_offset = struct.unpack_from(f"{endian}Q", data, off + 0x18)[0]
            sh_size = struct.unpack_from(f"{endian}Q", data, off + 0x20)[0]
        else:
            sh_flags = struct.unpack_from(f"{endian}I", data, off + 0x08)[0]
            sh_addr = struct.unpack_from(f"{endian}I", data, off + 0x0c)[0]
            sh_offset = struct.unpack_from(f"{endian}I", data, off + 0x10)[0]
            sh_size = struct.unpack_from(f"{endian}I", data, off + 0x14)[0]

        name = _get_str(name_idx)

        # Permissions from flags
        perms = ""
        if sh_flags & 0x1: perms += "W"
        if sh_flags & 0x2: perms += "A"
        if sh_flags & 0x4: perms += "X"

        # Section type
        type_names = {0: "NULL", 1: "PROGBITS", 2: "SYMTAB", 3: "STRTAB", 4: "RELA",
                      6: "DYNAMIC", 7: "NOTE", 8: "NOBITS", 9: "REL", 11: "DYNSYM", 14: "INIT_ARRAY", 15: "FINI_ARRAY"}
        sh_type_name = type_names.get(sh_type, f"0x{sh_type:x}")

        # Entropy of section data
        if sh_type != 8 and sh_offset + sh_size <= len(data) and sh_size > 0:  # not NOBITS
            section_data = data[sh_offset:sh_offset + sh_size]
            entropy = _calc_entropy(section_data)
        else:
            entropy = 0.0

        sections.append({
            "name": name or f"section_{i}",
            "type": sh_type_name,
            "address": f"0x{sh_addr:x}",
            "offset": f"0x{sh_offset:x}",
            "size": sh_size,
            "permissions": perms or "-",
            "entropy": entropy,
        })
    result["sections"] = sections

    # ── Security Features (from program headers) ──
    security = {
        "nx": False,        # Non-executable stack
        "pie": elf_type == 3,  # Position Independent Executable
        "canary": False,    # Stack canary
        "relro": "None",    # RELRO
        "stripped": True,    # No symbol table
    }

    has_gnu_stack = False
    has_gnu_relro = False

    for i in range(phnum):
        off = phoff + i * (0x38 if is64 else 0x20)
        if off + (0x38 if is64 else 0x20) > len(data):
            break
        p_type = struct.unpack_from(f"{endian}I", data, off)[0]
        if is64:
            p_flags = struct.unpack_from(f"{endian}I", data, off + 0x04)[0]
        else:
            p_flags = struct.unpack_from(f"{endian}I", data, off + 0x18)[0]

        # PT_GNU_STACK (0x6474e551)
        if p_type == 0x6474e551:
            has_gnu_stack = True
            # NX = stack is NOT executable (flag 0x1 = X)
            security["nx"] = (p_flags & 0x1) == 0

        # PT_GNU_RELRO (0x6474e552)
        if p_type == 0x6474e552:
            has_gnu_relro = True

    if not has_gnu_stack:
        security["nx"] = False  # Can't determine, assume no

    # Check for Full/Partial RELRO
    if has_gnu_relro:
        # Check if BIND_NOW is set in dynamic section (Full RELRO)
        # Look for DT_BIND_NOW or DT_FLAGS with DF_BIND_NOW
        has_bind_now = False
        for sec in sections:
            if sec["type"] == "DYNAMIC":
                dyn_off = int(sec["offset"], 16)
                dyn_size = sec["size"]
                entry_size = 16 if is64 else 8
                for j in range(0, dyn_size, entry_size):
                    if dyn_off + j + entry_size > len(data):
                        break
                    if is64:
                        d_tag = struct.unpack_from(f"{endian}q", data, dyn_off + j)[0]
                    else:
                        d_tag = struct.unpack_from(f"{endian}i", data, dyn_off + j)[0]
                    if d_tag == 24:  # DT_BIND_NOW
                        has_bind_now = True
                    if d_tag == 30:  # DT_FLAGS
                        if is64:
                            d_val = struct.unpack_from(f"{endian}Q", data, dyn_off + j + 8)[0]
                        else:
                            d_val = struct.unpack_from(f"{endian}I", data, dyn_off + j + 4)[0]
                        if d_val & 0x8:  # DF_BIND_NOW
                            has_bind_now = True
                    if d_tag == 0:  # DT_NULL — end
                        break
                break
        security["relro"] = "Full" if has_bind_now else "Partial"
    else:
        security["relro"] = "None"

    # Check for stack canary (__stack_chk_fail in symbols)
    # Check for stripped (no SYMTAB section)
    for sec in sections:
        if sec["type"] == "SYMTAB":
            security["stripped"] = False
        if sec["type"] == "DYNSYM":
            # Check symbols for __stack_chk_fail
            dynsym_off = int(sec["offset"], 16)
            dynsym_size = sec["size"]
            # We need the corresponding string table
            # Find .dynstr section
            for s2 in sections:
                if s2["name"] == ".dynstr":
                    dynstr_off = int(s2["offset"], 16)
                    dynstr_size = s2["size"]
                    if dynstr_off + dynstr_size <= len(data):
                        dynstr = data[dynstr_off:dynstr_off + dynstr_size]
                        entry_size = 24 if is64 else 16
                        for j in range(0, dynsym_size, entry_size):
                            if dynsym_off + j + entry_size > len(data):
                                break
                            st_name = struct.unpack_from(f"{endian}I", data, dynsym_off + j)[0]
                            if st_name < len(dynstr):
                                end = dynstr.index(0, st_name) if 0 in dynstr[st_name:] else len(dynstr)
                                sym_name = dynstr[st_name:end].decode('ascii', errors='replace')
                                if sym_name == "__stack_chk_fail":
                                    security["canary"] = True
                                    break
                    break

    result["security"] = security

    # ── Imports (from DYNSYM — functions with undefined binding) ──
    imports = []
    for sec in sections:
        if sec["type"] == "DYNSYM":
            dynsym_off = int(sec["offset"], 16)
            dynsym_size = sec["size"]
            for s2 in sections:
                if s2["name"] == ".dynstr":
                    dynstr_off = int(s2["offset"], 16)
                    dynstr_size = s2["size"]
                    if dynstr_off + dynstr_size <= len(data):
                        dynstr = data[dynstr_off:dynstr_off + dynstr_size]
                        entry_size = 24 if is64 else 16
                        for j in range(0, dynsym_size, entry_size):
                            if dynsym_off + j + entry_size > len(data):
                                break
                            st_name = struct.unpack_from(f"{endian}I", data, dynsym_off + j)[0]
                            if is64:
                                st_info = data[dynsym_off + j + 4] if dynsym_off + j + 4 < len(data) else 0
                                st_shndx = struct.unpack_from(f"{endian}H", data, dynsym_off + j + 6)[0]
                            else:
                                st_info = data[dynsym_off + j + 12] if dynsym_off + j + 12 < len(data) else 0
                                st_shndx = struct.unpack_from(f"{endian}H", data, dynsym_off + j + 14)[0]
                            
                            # SHN_UNDEF = 0 means it's an import
                            if st_name > 0 and st_name < len(dynstr) and st_shndx == 0:
                                end = dynstr.index(0, st_name) if 0 in dynstr[st_name:] else len(dynstr)
                                sym_name = dynstr[st_name:end].decode('ascii', errors='replace')
                                if sym_name:
                                    # Bind type
                                    bind = (st_info >> 4) & 0xf
                                    sym_type = st_info & 0xf
                                    type_str = {0: "NOTYPE", 1: "OBJECT", 2: "FUNC"}.get(sym_type, "OTHER")
                                    imports.append({"name": sym_name, "type": type_str})
                    break
            break
    result["imports"] = imports[:150]  # Cap at 150

    return result


# ─── PE Parsing ─────────────────────────────────────────────────────────────

def _parse_pe(data: bytes) -> Dict[str, Any]:
    """Parse PE (Windows executable) headers."""
    result: Dict[str, Any] = {}
    endian = '<'  # PE is always LE

    e_lfanew = struct.unpack_from(f"{endian}I", data, 0x3c)[0]
    if e_lfanew + 0x18 > len(data):
        return {"error": "Invalid PE header"}

    machine = struct.unpack_from(f"{endian}H", data, e_lfanew + 4)[0]
    machine_map = {0x014c: 'x86', 0x8664: 'x64', 0x01c0: 'ARM', 0xaa64: 'ARM64'}
    result["architecture"] = machine_map.get(machine, f"Unknown (0x{machine:x})")

    num_sections = struct.unpack_from(f"{endian}H", data, e_lfanew + 6)[0]
    characteristics = struct.unpack_from(f"{endian}H", data, e_lfanew + 0x16)[0]

    size_opt_header = struct.unpack_from(f"{endian}H", data, e_lfanew + 0x14)[0]
    opt_offset = e_lfanew + 0x18
    magic = struct.unpack_from(f"{endian}H", data, opt_offset)[0]
    is64 = magic == 0x20b  # PE32+ 

    result["bitClass"] = 64 if is64 else 32
    result["endianness"] = "Little Endian"
    result["entryPoint"] = struct.unpack_from(f"{endian}I", data, opt_offset + 0x10)[0]

    pe_type_parts = []
    if characteristics & 0x0002:
        pe_type_parts.append("Executable")
    if characteristics & 0x2000:
        pe_type_parts.append("DLL")
    if characteristics & 0x0001:
        pe_type_parts.append("No Relocations")
    result["peType"] = " | ".join(pe_type_parts) if pe_type_parts else "Unknown"

    # DLL Characteristics (security features)
    if is64:
        dll_char_offset = opt_offset + 0x46
    else:
        dll_char_offset = opt_offset + 0x46
    
    dll_characteristics = 0
    if dll_char_offset + 2 <= len(data):
        dll_characteristics = struct.unpack_from(f"{endian}H", data, dll_char_offset)[0]

    security = {
        "nx": bool(dll_characteristics & 0x0100),       # IMAGE_DLLCHARACTERISTICS_NX_COMPAT
        "pie": bool(dll_characteristics & 0x0040),       # IMAGE_DLLCHARACTERISTICS_DYNAMIC_BASE (ASLR)
        "canary": bool(dll_characteristics & 0x0800) if is64 else False,  # /GS flag (approximate)
        "relro": "N/A (PE)",
        "stripped": bool(characteristics & 0x0200),       # IMAGE_FILE_DEBUG_STRIPPED
        "cfg": bool(dll_characteristics & 0x4000),        # Control Flow Guard
        "safeseh": bool(dll_characteristics & 0x0400),    # IMAGE_DLLCHARACTERISTICS_NO_SEH (inverse)
    }
    result["security"] = security

    # Sections
    section_offset = opt_offset + size_opt_header
    sections = []
    for i in range(num_sections):
        off = section_offset + i * 40
        if off + 40 > len(data):
            break
        name = data[off:off+8].split(b'\x00')[0].decode('ascii', errors='replace')
        virtual_size = struct.unpack_from(f"{endian}I", data, off + 8)[0]
        virtual_addr = struct.unpack_from(f"{endian}I", data, off + 12)[0]
        raw_size = struct.unpack_from(f"{endian}I", data, off + 16)[0]
        raw_ptr = struct.unpack_from(f"{endian}I", data, off + 20)[0]
        chars = struct.unpack_from(f"{endian}I", data, off + 36)[0]

        perms = ""
        if chars & 0x20000000: perms += "X"
        if chars & 0x40000000: perms += "R"
        if chars & 0x80000000: perms += "W"

        entropy = 0.0
        if raw_size > 0 and raw_ptr + raw_size <= len(data):
            entropy = _calc_entropy(data[raw_ptr:raw_ptr + raw_size])

        sections.append({
            "name": name,
            "type": "CODE" if (chars & 0x20) else "DATA" if (chars & 0x40) else "BSS" if (chars & 0x80) else "OTHER",
            "address": f"0x{virtual_addr:x}",
            "offset": f"0x{raw_ptr:x}",
            "size": raw_size,
            "permissions": perms or "-",
            "entropy": entropy,
        })
    result["sections"] = sections

    # Imports from Import Directory Table
    imports = []
    if is64:
        import_dir_rva_off = opt_offset + 0x78 + 8  # Import Table is 2nd data dir entry
    else:
        import_dir_rva_off = opt_offset + 0x60 + 8

    # Simplified — just note we'd need RVA-to-file-offset conversion for full parsing
    result["imports"] = imports  # Will be populated by string analysis fallback

    return result


# ─── Main entry point ───────────────────────────────────────────────────────

def analyze_file(file_bytes: bytes, filename: str) -> Dict[str, Any]:
    """
    Perform comprehensive static analysis on a binary file.
    Returns a rich metadata dictionary.
    """
    result: Dict[str, Any] = {}

    # ── File metadata ──
    result["filename"] = filename
    result["fileSize"] = len(file_bytes)
    result["fileSizeHuman"] = _human_size(len(file_bytes))
    result["md5"] = hashlib.md5(file_bytes).hexdigest()
    result["sha256"] = hashlib.sha256(file_bytes).hexdigest()
    result["magicBytes"] = " ".join(f"{b:02X}" for b in file_bytes[:16])
    result["overallEntropy"] = _calc_entropy(file_bytes)

    # ── Detect file type ──
    if len(file_bytes) >= 4 and file_bytes[:4] == b'\x7fELF':
        result["format"] = "ELF"
        result.update(_parse_elf(file_bytes))
    elif len(file_bytes) >= 2 and file_bytes[:2] == b'MZ':
        result["format"] = "PE"
        result.update(_parse_pe(file_bytes))
    elif len(file_bytes) >= 4 and file_bytes[:4] in (b'\xfe\xed\xfa\xce', b'\xfe\xed\xfa\xcf', b'\xce\xfa\xed\xfe', b'\xcf\xfa\xed\xfe'):
        result["format"] = "Mach-O"
        result["architecture"] = "Unknown"
        result["sections"] = []
        result["security"] = {}
        result["imports"] = []
    else:
        result["format"] = "Unknown"
        result["architecture"] = "Unknown"
        result["sections"] = []
        result["security"] = {}
        result["imports"] = []

    # ── Packing detection heuristic ──
    if result["overallEntropy"] > 7.0:
        result["packingStatus"] = "Likely Packed/Encrypted (high entropy)"
    elif result["overallEntropy"] > 6.5:
        result["packingStatus"] = "Possibly Packed"
    else:
        result["packingStatus"] = "Not Packed"

    # ── Notable strings ──
    result["notableStrings"] = _extract_notable_strings(file_bytes)

    return result


def _human_size(size: int) -> str:
    for unit in ['B', 'KB', 'MB', 'GB']:
        if size < 1024:
            return f"{size:.1f} {unit}"
        size /= 1024
    return f"{size:.1f} TB"
