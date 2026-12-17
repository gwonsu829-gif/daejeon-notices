"""Read public notices from stdin. No macros, file extraction or external links."""
import sys, io, struct, zlib, re, json, zipfile, pathlib
from xml.etree import ElementTree as ET
sys.path.append(str(pathlib.Path(__file__).parent/'tmp'/'lib'))
LIMIT=12*1024*1024
def hwp(data):
    import olefile
    with olefile.OleFileIO(io.BytesIO(data)) as f:
        header=f.openstream('FileHeader').read()
        if not header.startswith(b'HWP Document File') or header[36]&6:
            raise ValueError()
        for path in sorted(f.listdir(),key=lambda p:p[-1]):
            if path[0]!='BodyText' or not path[-1].startswith('Section'): continue
            raw=f.openstream(path).read()
            if header[36]&1: raw=zlib.decompressobj(-15).decompress(raw,LIMIT)
            if len(raw)>=LIMIT: raise ValueError()
            i=0
            while i+4<=len(raw):
                row=struct.unpack_from('<I',raw,i)[0];i+=4
                size=row>>20
                if size==4095: size=struct.unpack_from('<I',raw,i)[0];i+=4
                if i+size>len(raw): raise ValueError()
                if row&1023==67:
                    s=raw[i:i+size].decode('utf-16le','ignore')
                    yield re.sub(r'[\x01-\x09\x0b\x0c\x0e-\x17].{7}', ' ', s,flags=re.S)
                i+=size
def hwpx(data):
    with zipfile.ZipFile(io.BytesIO(data)) as f:
        if sum(z.file_size for z in f.infolist())>LIMIT*4: raise ValueError()
        for z in f.infolist():
            if re.fullmatch(r'Contents/section\d+\.xml',z.filename):
                raw=f.read(z)
                if b'<!DOCTYPE' in raw or b'<!ENTITY' in raw: raise ValueError()
                for t in ET.fromstring(raw).iter():
                    if t.tag.endswith('}t') and t.text: yield t.text
def pdf(data):
    import pypdf
    reader=pypdf.PdfReader(io.BytesIO(data))
    if reader.is_encrypted or len(reader.pages)>60: raise ValueError()
    for p in reader.pages: yield p.extract_text() or ''
def extract(data):
    if len(data)>LIMIT: raise ValueError()
    kind='PDF' if data.startswith(b'%PDF') else 'HWPX' if data.startswith(b'PK') else 'HWP'
    chunk=[];length=0
    for line in {'PDF':pdf,'HWPX':hwpx,'HWP':hwp}[kind](data):
        length+=len(line)
        if length>1000000: raise ValueError()
        chunk.append(line)
    text=re.sub(r'[\s\x00-\x1f]+',' ',' '.join(chunk))
    return kind,text
if __name__=='__main__':
    k,t=extract(sys.stdin.buffer.read(LIMIT+1))
    sys.stdout.buffer.write(json.dumps([k,t],ensure_ascii=False).encode('utf-8'))
