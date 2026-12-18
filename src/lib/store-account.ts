import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

export interface Address { name: string; phone: string; line: string; city: string; pin: string }
export interface CartItem { f: number; s: number; q: number }

export async function loadAccount() {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || !user.email_confirmed_at) return null;
  const { data: profile, error } = await supabase.from('profiles').select('name,address').eq('id', user.id).maybeSingle();
  if (error) throw error;
  let name = profile?.name || String(user.user_metadata['name'] || user.email?.split('@')[0] || 'Friend');
  if (!profile) {
    const { error: saveError } = await supabase.from('profiles').insert({ id: user.id, name });
    if (saveError) throw saveError;
  }
  const { data: rows, error: orderError } = await supabase.from('orders').select('id,created_at,items,address,payment_method,total_cents').eq('user_id', user.id).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(50);
  if (orderError) throw orderError;
  return { user: { id: user.id, name, email: user.email || '' }, address: profile?.address, orders: (rows || []).map(orderFromRow) };
}

function orderFromRow(row: { id: string; created_at: string; items: Json; address: Json; payment_method: string; total_cents: number }) {
  return { id: row.id, at: new Date(row.created_at).getTime(), items: row.items as unknown as CartItem[], addr: row.address as unknown as Address, pay: row.payment_method, total: row.total_cents / 100 };
}

export async function authenticate(email: string, password: string, name?: string) {
  if (name) {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: window.location.origin } });
    if (error) throw error;
    return Boolean(data.session);
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return true;
}

export async function saveAccount(id: string, name: string, email: string, previousEmail: string) {
  const { error } = await supabase.from('profiles').update({ name }).eq('id', id);
  if (error) throw error;
  if (email !== previousEmail) {
    const { error: emailError } = await supabase.auth.updateUser({ email }, { emailRedirectTo: window.location.origin });
    if (emailError) throw emailError;
  }
}

export async function saveAddress(id: string, address: Address) {
  const { error } = await supabase.from('profiles').update({ address: address as unknown as Json }).eq('id', id);
  if (error) throw error;
}

export async function submitDemoOrder(items: CartItem[], address: Address, payment: string) {
  const { data, error } = await supabase.rpc('place_demo_order', { p_items: items as unknown as Json, p_address: address as unknown as Json, p_payment: payment });
  if (error) throw error;
  return orderFromRow(data);
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}