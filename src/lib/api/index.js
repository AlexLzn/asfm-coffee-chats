// Picks the backend. With VITE_SUPABASE_URL set the app talks to Supabase; without it, the demo.
import * as live from './supabase.js';
import * as demo from './demo.js';

export const api = import.meta.env.VITE_SUPABASE_URL ? live : demo;
