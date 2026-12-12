import { NextResponse, type NextRequest } from 'next/server';
import { isUuid } from '@/lib/supabase-filter';
import { getServerClient } from '@/utils/supabase/server';

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isUuid(id)) return NextResponse.json({ error: 'Invalid conversation' }, { status: 400 });

  const client = await getServerClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: clearedAt, error } = await client.rpc('clear_my_conversation', { target_id: id });
  if (error) return NextResponse.json({ error: 'Could not clear conversation' }, { status: 500 });
  if (!clearedAt) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  return NextResponse.json({ clearedAt });
}
