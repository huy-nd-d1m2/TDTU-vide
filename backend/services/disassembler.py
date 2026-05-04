from capstone import *

def disassemble_hex(hex_data: str, architecture: str, base_address: int = 0) -> str:
    arch_map = {
        'x86': (CS_ARCH_X86, CS_MODE_32),
        'x86_64': (CS_ARCH_X86, CS_MODE_64),
        'x64': (CS_ARCH_X86, CS_MODE_64),
        'ARM': (CS_ARCH_ARM, CS_MODE_ARM),
        'AArch64': (CS_ARCH_ARM64, CS_MODE_ARM),
        'ARM64': (CS_ARCH_ARM64, CS_MODE_ARM),
        'MIPS': (CS_ARCH_MIPS, CS_MODE_MIPS32)
    }

    if architecture not in arch_map:
        return f"; Architecture {architecture} is currently not supported by the disassembler."

    cs_arch, cs_mode = arch_map[architecture]
    
    try:
        md = Cs(cs_arch, cs_mode)
        code = bytes.fromhex(hex_data)
        
        assembly_lines = []
        for i in md.disasm(code, base_address):
            # Format cleanly like IDA
            assembly_lines.append(f"0x{i.address:08x}  {i.mnemonic:<8} {i.op_str}")
        
        if not assembly_lines:
            return "; No instructions could be decoded from this section."
            
        return "\n".join(assembly_lines)
    except Exception as e:
        return f"; Error during disassembly: {str(e)}"
