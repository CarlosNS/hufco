import { processFile } from './job';

// The DOM types describe the page side; a worker has the same two members.
const scope = self as unknown as Worker;

scope.onmessage = async ({ data }: MessageEvent<File>) => {
  const result = await processFile(data.name, new Uint8Array(await data.arrayBuffer()));
  scope.postMessage(result, result.kind === 'failed' ? [] : [result.data.buffer]);
};

// A file that cannot be read rejects above; report it as an error of the worker.
self.addEventListener('unhandledrejection', (event) => {
  throw event.reason;
});
