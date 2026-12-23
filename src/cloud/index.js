// Gabungan API online. share.js datang dari tahap 3, history.js dari tahap 4.
import { coreApi, makeClient } from './core';
import { shareApi } from './share';
import { historyApi } from './history';

export { cloudReady } from './config';
export { createSync } from './sync';
export const makeApi = client => ({ ...coreApi(client), ...shareApi(client), ...historyApi(client) });

// Dibuat saat berkas ini dimuat, supaya ?undangan= sudah terpasang lagi sebelum App.js membacanya. null kalau belum disiapkan.
const client = makeClient();
export const api = client && makeApi(client);
