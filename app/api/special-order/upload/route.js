// Special order form, before paying: one one-time upload link so the customer's browser sends their
// photo / logo straight to Supabase Storage (private customer-uploads bucket). /api/special-order
// checks the file is really there before the card is charged.
import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { supabaseAdmin, BUCKETS } from '@/lib/supabase/admin';
import { DESIGN_TYPES } from '@/lib/special-order';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { b = {}; }
  const ext = DESIGN_TYPES[String(b?.type || '')];
  if (!ext) return NextResponse.json({ ok: false, error: 'Upload a PNG, JPG, WEBP, GIF or SVG file, or choose to email it after ordering.' }, { status: 400 });

  const sb = supabaseAdmin();
  if (!sb) {
    // local demo without Supabase: no uploads. A live server must never skip them (the file would be lost)
    if (process.env.NODE_ENV === 'production' && process.env.SHOP_MEMORY_FALLBACK !== '1') {
      console.error('special order upload refused: this server has no database connection (check its environment variables)');
      return NextResponse.json({ ok: false, error: 'Online ordering is down for a moment, and nothing was charged. Please try again shortly or email us.' }, { status: 503 });
    }
    return NextResponse.json({ ok: true, mode: 'none' });
  }

  const uploadId = randomUUID();
  const path = `special/${uploadId}/design.${ext}`;
  try {
    const { data, error } = await sb.storage.from(BUCKETS.uploads).createSignedUploadUrl(path, { upsert: true });
    if (error) throw error;
    return NextResponse.json({ ok: true, mode: 'storage', uploadId, bucket: BUCKETS.uploads, path: data.path || path, token: data.token });
  } catch (e) {
    console.error('special order upload url', e);
    return NextResponse.json({ ok: false, error: 'Upload is not available right now. Try again, or choose to email your design after ordering.' }, { status: 500 });
  }
}
