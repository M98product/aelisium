// Elysium by Kinetiq — HYPE is the gas token. Testnet 99801, mainnet 99901.
export const NETWORKS = {
  testnet: { id: 99801, name: 'Elysium Testnet', rpc: 'https://testnet-rpc.elysium.kinetiq.xyz' },
  mainnet: { id: 99901, name: 'Elysium', rpc: '' },
};
export const NETWORK = process.env.NEXT_PUBLIC_ELYSIUM_NETWORK === 'mainnet' ? 'mainnet' : 'testnet';
export const NET = NETWORKS[NETWORK];
export const EXPLORER = (process.env.NEXT_PUBLIC_ELYSIUM_EXPLORER || '').replace(/\/$/, '');

export const elysium = {
  id: NET.id,
  name: NET.name,
  nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 },
  rpcUrls: { default: { http: ['/api/rpc'] } },
  testnet: NETWORK === 'testnet',
};
