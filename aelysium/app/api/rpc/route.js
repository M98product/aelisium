import { NET } from '@/lib/elysium';
import { limited } from '@/lib/rate';

export const runtime = 'nodejs';

const ALLOWED = new Set(['eth_chainId', 'net_version', 'eth_blockNumber', 'eth_getBalance', 'eth_getTransactionCount', 'eth_estimateGas', 'eth_gasPrice',
  'eth_maxPriorityFeePerGas', 'eth_feeHistory', 'eth_sendRawTransaction', 'eth_getTransactionReceipt', 'eth_getTransactionByHash', 'eth_call', 'eth_getCode', 'eth_getBlockByNumber']);

const err = (id, message, code = -32601) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

export async function POST(req) {
  const url = process.env.ELYSIUM_RPC_URL || NET.rpc;
  if (!url) return Response.json(err(null, 'ELYSIUM_RPC_URL is not set for mainnet.', -32000), { status: 500 });
  if (limited(req, 'rpc', 600, 60 * 1000)) return Response.json(err(null, 'Rate limited', -32005), { status: 429 });
  let body;
  try { body = await req.json(); } catch { return Response.json(err(null, 'Parse error', -32700), { status: 400 }); }
  const list = Array.isArray(body) ? body : [body];
  if (list.length > 20) return Response.json(err(null, 'Batch too large', -32600), { status: 400 });
  const blocked = list.find(m => !ALLOWED.has(m?.method));
  if (blocked) return Response.json(Array.isArray(body) ? list.map(m => err(m?.id, 'Method not allowed')) : err(blocked?.id, 'Method not allowed'));
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  if (!r) return Response.json(err(null, 'Elysium RPC is unreachable', -32000), { status: 502 });
  return new Response(await r.text(), { status: r.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
