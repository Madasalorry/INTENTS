type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

export async function record(query: Query, name: string, props: Record<string, unknown>) {
  const userId = props.user_id ?? props.sender_id ?? props.recipient_id ?? props.blocker_id ?? props.reporter_id ?? null;
  const variant = props.variant == null ? null : String(props.variant);
  await query(`insert into events (id, name, user_id, props, variant) values ($1, $2, $3, $4::jsonb, $5)`, [
    `evt-${crypto.randomUUID()}`,
    name,
    userId,
    JSON.stringify({ ...props, timestamp: new Date().toISOString() }),
    variant,
  ]);
}
