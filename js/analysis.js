// Turns a recorded trial into dwell times, region shares and heatmaps. No page code in here.
window.Analysis = (() => {
  // Events after which the cursor is no longer known to be on the image.
  const BREAKS = new Set(["leave", "blur", "hidden"]);

  // Browsers send nothing while the mouse is still, so each sample lasts until the next sample,
  // the next break, or the end of the trial.
  function dwells(trial) {
    const { samples, events, duration } = trial;
    const breakAfter = new Map(); // samples seen so far -> time of the first break
    for (const e of events) {
      if (BREAKS.has(e.type) && !breakAfter.has(e.n)) breakAfter.set(e.n, e.t);
    }
    return samples.map(([t], i) => {
      const next = i + 1 < samples.length ? samples[i + 1][0] : duration;
      const stop = breakAfter.has(i + 1) ? breakAfter.get(i + 1) : Infinity;
      return Math.max(0, Math.min(next, stop, duration) - t);
    });
  }

  function regionAt(regions, u, v) {
    for (const [name, [x, y, w, h]] of Object.entries(regions || {})) {
      if (u >= x && u < x + w && v >= y && v < y + h) return name;
    }
    return "elsewhere";
  }

  // Dwell time per region, by where the centre of the spotlight was.
  function regionTimes(trial, regions, stage) {
    const times = Object.fromEntries([...Object.keys(regions || {}), "elsewhere"].map((k) => [k, 0]));
    dwells(trial).forEach((ms, i) => {
      const [, x, y] = trial.samples[i];
      times[regionAt(regions, x / stage.width, y / stage.height)] += ms;
    });
    return times;
  }

  // Dwell-weighted Gaussian density, scaled to 0-1. `sources` is [{trial, stage, radius}].
  // Each trial counts equally, so slow viewers do not dominate a combined map.
  function heatmap(sources, cols, rows) {
    const total = new Float64Array(cols * rows);
    for (const { trial, stage, radius } of sources) {
      const ms = dwells(trial);
      const sum = ms.reduce((a, b) => a + b, 0);
      if (!sum) continue;
      const grid = new Float64Array(cols * rows);
      trial.samples.forEach(([, x, y], i) => {
        const c = Math.min(cols - 1, Math.max(0, Math.floor((x / stage.width) * cols)));
        const r = Math.min(rows - 1, Math.max(0, Math.floor((y / stage.height) * rows)));
        grid[r * cols + c] += ms[i] / sum;
      });
      const sigma = (radius / 2 / stage.width) * cols;
      const smooth = blurAxis(blurAxis(grid, cols, rows, sigma, true), cols, rows, sigma, false);
      smooth.forEach((v, i) => { total[i] += v; });
    }
    const max = total.reduce((a, b) => Math.max(a, b), 0);
    return max ? total.map((v) => v / max) : total;
  }

  function blurAxis(grid, cols, rows, sigma, horizontal) {
    const reach = Math.ceil(sigma * 3);
    const kernel = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * sigma ** 2)));
    const out = new Float64Array(grid.length);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = grid[r * cols + c];
        if (!v) continue;
        for (let k = -reach; k <= reach; k++) {
          const rr = horizontal ? r : r + k;
          const cc = horizontal ? c + k : c;
          if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) out[rr * cols + cc] += v * kernel[k + reach];
        }
      }
    }
    return out;
  }

  return { dwells, regionAt, regionTimes, heatmap };
})();
