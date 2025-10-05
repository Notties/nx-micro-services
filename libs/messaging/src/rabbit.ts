import * as amqp from "amqplib";

type Conn = Awaited<ReturnType<typeof amqp.connect>>; // -> Connection
type Ch = Awaited<ReturnType<Conn["createChannel"]>>; // -> Channel

export type RabbitConn = { conn: Conn; ch: Ch };

export async function createRabbit(url: string): Promise<RabbitConn> {
  const conn = await amqp.connect(url); // conn: Conn (Connection)
  const ch = await conn.createChannel(); // ch: Ch (Channel)
  return { conn, ch };
}

export async function assertExchange(
  ch: Ch,
  name: string,
  type: "topic" | "direct" | "fanout" = "topic"
) {
  await ch.assertExchange(name, type, { durable: true });
}

export async function publishJson(
  ch: Ch,
  exchange: string,
  routingKey: string,
  payload: unknown
) {
  const buf = Buffer.from(JSON.stringify(payload));
  ch.publish(exchange, routingKey, buf, {
    contentType: "application/json",
    persistent: true,
  });
}

export async function bindQueue(
  ch: Ch,
  queue: string,
  exchange: string,
  pattern: string
) {
  await ch.assertQueue(queue, { durable: true });
  await ch.bindQueue(queue, exchange, pattern);
}
