import { crc32, deflateSync } from 'node:zlib';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function pngChunk(type: string, data: Buffer): Buffer {
  const chunk = Buffer.allocUnsafe(data.length + 12);
  chunk.writeUInt32BE(data.length, 0);
  chunk.write(type, 4, 'ascii');
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, data.length + 8)), data.length + 8);
  return chunk;
}

/** Use 16 gray levels at the original raster dimensions for OCR candidates only. */
export function compactOcrRaster(rgba: Uint8ClampedArray, width: number, height: number): Buffer {
  const pixels = width * height;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      width > 4096 || height > 4096 || pixels > 4_000_000 || rgba.length !== pixels * 4) {
    throw new Error('ocr_raster_pixel_limit');
  }

  // PNG filter 0 followed by two four-bit grayscale samples per byte.
  const stride = 1 + Math.ceil(width / 2);
  const scanlines = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride + 1;
    for (let x = 0; x < width; x++) {
      const source = (y * width + x) * 4;
      const sample = (77 * rgba[source]! + 150 * rgba[source + 1]! + 29 * rgba[source + 2]! + 128) >> 12;
      const target = rowStart + (x >> 1);
      scanlines[target] = scanlines[target]! | (x % 2 === 0 ? sample << 4 : sample);
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 4;
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(scanlines)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}
