import { EXRLoader } from '../vendor/ice-exr-loader.js';

self.onmessage = async ({ data: url }) => {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HDR request failed with HTTP ${response.status}`);
    const { data, width, height, format, type } = new EXRLoader().parse(await response.arrayBuffer());
    self.postMessage({ data, width, height, format, type }, [data.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
