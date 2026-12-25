import { parentPort } from 'node:worker_threads'
import { readFile } from 'node:fs/promises'
import { createRedactor } from './vendor/pii/dist/index.js'

// The SDK verifies the pinned SHA-256 hashes. Never fetch assets on the network.
const model = await createRedactor({
  size: 'small',
  variant: 'q4',
  engine: 'builtin',
  cache: false,
  verify: true,
  fetch: async (url) => {
    const file = new URL(url).pathname.split('/').pop()
    if (!['model_q4.onnx', 'tokenizer.web.json'].includes(file)) throw Error('Unknown model asset')
    return new Response(await readFile(new URL('./model/' + file, import.meta.url)))
  },
})
parentPort.on('message', async (text) => {
  try {
    parentPort.postMessage((await model.redact(text)).spans.length > 0)
  } catch {
    parentPort.postMessage(null)
  }
})
parentPort.postMessage('ready')
