import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { compactOcrRaster } from '../dist/pdf/compact-ocr-raster.js';

test('compact OCR raster has the same dimensions and decodes gray levels in odd-width rows', async () => {
  const rgba = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255, 255, 0, 0, 255]);
  const image = await loadImage(compactOcrRaster(rgba, 3, 1));
  assert.equal(image.width, 3);
  assert.equal(image.height, 1);
  const context = createCanvas(3, 1).getContext('2d');
  context.drawImage(image, 0, 0);
  assert.deepEqual([...context.getImageData(0, 0, 3, 1).data], [0, 0, 0, 255, 255, 255, 255, 255, 68, 68, 68, 255]);
});

test('a maximum-size high-entropy scan fits the unchanged two MiB OCR byte limit', () => {
  const rgba = new Uint8ClampedArray(4_000_000 * 4);
  let state = 0x12345678;
  for (let i = 0; i < rgba.length; i++) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    rgba[i] = state & 255;
  }
  assert.ok(compactOcrRaster(rgba, 2000, 2000).length < 2 * 1024 * 1024);
  assert.throws(() => compactOcrRaster(rgba, 2000, 2001), /ocr_raster_pixel_limit/);
});
