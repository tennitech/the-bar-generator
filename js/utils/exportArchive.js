// Store the already encoded image files directly in a ZIP archive (method 0).
const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let crc = index;
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  return crc;
});

async function checksum(blob, signal) {
  const reader = blob.stream().getReader();
  let crc = 0xffffffff;
  try {
    while (true) {
      signal.throwIfAborted();
      const { value, done } = await reader.read();
      if (done) break;
      for (const byte of value) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
    }
    return (crc ^ 0xffffffff) >>> 0;
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
}

export async function createExportArchive(files, signal) {
  const encoder = new TextEncoder();
  const entries = [], directory = [];
  let offset = 0, directorySize = 0;
  for (const { name, blob } of files) {
    const filename = encoder.encode(name);
    const crc = await checksum(blob, signal);

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);       // ZIP 2.0
    local.setUint16(6, 0x0800, true);   // UTF-8 filename
    local.setUint16(12, 0x0021, true);  // January 1, 1980 in DOS date format
    local.setUint32(14, crc, true);
    local.setUint32(18, blob.size, true);
    local.setUint32(22, blob.size, true);
    local.setUint16(26, filename.length, true);
    entries.push(local.buffer, filename, blob);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);     // Made by ZIP 2.0
    // The common fields from “version needed” through “extra field length”
    // have the same layout in both headers.
    new Uint8Array(central.buffer).set(new Uint8Array(local.buffer, 4), 6);
    central.setUint32(42, offset, true);
    directory.push(central.buffer, filename);
    directorySize += central.byteLength + filename.length;
    offset += local.byteLength + filename.length + blob.size;
  }
  signal.throwIfAborted();
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...entries, ...directory, end.buffer], { type: 'application/zip' });
}
