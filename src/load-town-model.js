const chunkSize = 512 * 1024;

async function readRange(url, start, end, total) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Range: `bytes=${start}-${end}` },
        signal: AbortSignal.timeout(9000),
      });
      if (start === 0 && response.status === 200) {
        return { bytes: await response.arrayBuffer(), complete: true };
      }
      const range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get("content-range") ?? "");
      if (response.status !== 206 || !range || Number(range[1]) !== start) {
        throw new Error("Invalid model byte range");
      }
      const length = Number(range[3]);
      const stop = Math.min(end + 1, length);
      if (length > 64 * 1024 * 1024 || (total && total !== length) || Number(range[2]) !== stop - 1) {
        throw new Error("Unexpected model size");
      }
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength !== stop - start) throw new Error("Incomplete model segment");
      return { bytes, length };
    } catch (error) {
      if (attempt === 2) throw error;
    }
  }
}

export async function loadTownModel(loader, asset) {
  if (!document.querySelector('meta[name="town-range-loading"]') || !AbortSignal.timeout) {
    return loader.loadAsync(asset);
  }
  const url = new URL(asset, document.baseURI);
  let model;
  try {
    const first = await readRange(url, 0, chunkSize - 1);
    if (first.complete) {
      model = first.bytes;
    } else {
      const assembled = new Uint8Array(first.length);
      assembled.set(new Uint8Array(first.bytes));
      let offset = chunkSize;
      const loadRemaining = async () => {
        while (offset < first.length) {
          const start = offset;
          offset += chunkSize;
          const { bytes } = await readRange(url, start, start + chunkSize - 1, first.length);
          assembled.set(new Uint8Array(bytes), start);
        }
      };
      await Promise.all(Array.from({ length: 6 }, loadRemaining));
      model = assembled.buffer;
    }
  } catch {
    return loader.loadAsync(asset);
  }
  return loader.parseAsync(model, new URL(".", url).href);
}
