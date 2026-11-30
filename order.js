import {readdir} from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const dir = process.argv[2] ?? '/frames';
const names = (await readdir(dir)).filter(name => name.toLowerCase().endsWith('.png')).sort();
const frames = [];

for (const name of names) {
  const pixels = await sharp(path.join(dir, name))
    .flatten({background: '#000000'})
    .resize(16, 16, {fit: 'fill'})
    .toColourspace('srgb')
    .removeAlpha()
    .raw()
    .toBuffer();
  frames.push(pixels);
}

const count = frames.length;
const distances = new Float32Array(count * count);
for (let i = 0; i < count; i++) {
  for (let j = 0; j < i; j++) {
    let distance = 0;
    for (let k = 0; k < frames[i].length; k++) {
      const difference = frames[i][k] - frames[j][k];
      distance += difference * difference;
    }
    distances[i * count + j] = distance;
    distances[j * count + i] = distance;
  }
}

function distance(a, b) {
  return distances[a * count + b];
}

function makePath(start) {
  const used = new Uint8Array(count);
  const order = [start];
  used[start] = 1;
  while (order.length < count) {
    const last = order[order.length - 1];
    let nearest = -1;
    for (let i = 0; i < count; i++) {
      if (!used[i] && (nearest === -1 || distance(last, i) < distance(last, nearest))) {
        nearest = i;
      }
    }
    used[nearest] = 1;
    order.push(nearest);
  }
  return order;
}

function improve(order) {
  for (let pass = 0; pass < 5; pass++) {
    let changed = false;
    for (let i = 0; i < count - 2; i++) {
      for (let j = i + 2; j < count; j++) {
        const oldCost = distance(order[i], order[i + 1])
          + (j + 1 < count ? distance(order[j], order[j + 1]) : 0);
        const newCost = distance(order[i], order[j])
          + (j + 1 < count ? distance(order[i + 1], order[j + 1]) : 0);
        if (newCost < oldCost) {
          for (let left = i + 1, right = j; left < right; left++, right--) {
            [order[left], order[right]] = [order[right], order[left]];
          }
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
}

function pathCost(order) {
  let cost = 0;
  for (let i = 1; i < order.length; i++) cost += distance(order[i - 1], order[i]);
  return cost;
}

if (count > 0) {
  let best;
  let bestCost = Infinity;
  const starts = Math.min(count, 8);
  for (let i = 0; i < starts; i++) {
    const order = makePath(Math.floor(i * count / starts));
    improve(order);
    const cost = pathCost(order);
    if (cost < bestCost) {
      best = order;
      bestCost = cost;
    }
  }

  function brightness(frame) {
    let sum = 0;
    for (let i = 0; i < frame.length; i += 3) {
      sum += 0.2126 * frame[i] + 0.7152 * frame[i + 1] + 0.0722 * frame[i + 2];
    }
    return sum;
  }

  if (brightness(frames[best[0]]) > brightness(frames[best[count - 1]])) best.reverse();
  for (const index of best) console.log(names[index]);
}
