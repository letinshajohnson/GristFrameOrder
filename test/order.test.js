import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import sharp from 'sharp';

const script = path.resolve('order.js');

test('orders the supplied digit frames', () => {
  const output = execFileSync(process.execPath, [script, 'examples/digits'], {encoding: 'utf8'});
  assert.deepEqual(output.trim().split('\n'), [
    '27cecfd2.png',
    '4e8585ae.png',
    '79e53b10.png',
    'c93f39e4.png',
    '914dc7bc.png',
  ]);
});

test('orders shuffled image brightness, including grayscale and alpha images', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'frame-order-'));
  try {
    for (const [name, value, grayscale, alpha] of [
      ['z.png', 10, false, false],
      ['a.png', 100, true, false],
      ['m.png', 200, false, true],
    ]) {
      const image = sharp({
        create: {
          width: 16,
          height: 16,
          channels: alpha ? 4 : 3,
          background: {r: value, g: value, b: value, alpha: 1},
        },
      });
      if (grayscale) image.toColourspace('b-w');
      await image.png().toFile(path.join(dir, name));
    }
    await writeFile(path.join(dir, 'ignore.txt'), 'not a frame');
    const output = execFileSync(process.execPath, [script, dir], {encoding: 'utf8'});
    assert.deepEqual(output.trim().split('\n'), ['z.png', 'a.png', 'm.png']);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('empty directories produce no output and invalid PNGs fail', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'frame-order-'));
  try {
    assert.equal(execFileSync(process.execPath, [script, dir], {encoding: 'utf8'}), '');
    await writeFile(path.join(dir, 'broken.png'), 'not a PNG');
    const result = spawnSync(process.execPath, [script, dir], {encoding: 'utf8'});
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /unsupported image format/i);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});
