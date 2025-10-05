import "dotenv/config";
import express from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import {
  createRabbit,
  assertExchange,
  bindQueue,
} from "../../../libs/messaging/src/rabbit";

const PORT = process.env.PORT ? Number(process.env.PORT) : 3002;
const RABBIT_URL = process.env.RABBITMQ_URL || "amqp://rabbitmq:5672";
const EXCHANGE = process.env.USER_EXCHANGE || "user.events";
const QUEUE = process.env.POST_QUEUE || "post.user-events.q";

type Post = { id: string; userId: string; title: string };
const posts: Post[] = [];
const userNames = new Map<string, string>();

async function bootstrap() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(pinoHttp());

  try {
    const { ch } = await createRabbit(RABBIT_URL);
    await assertExchange(ch, EXCHANGE, "topic");
    await bindQueue(ch, QUEUE, EXCHANGE, "user.*");
    await ch.consume(QUEUE, (msg) => {
      if (!msg) return;
      try {
        const content = JSON.parse(msg.content.toString());
        if (msg.fields.routingKey === "user.created" && content?.user) {
          userNames.set(content.user.id, content.user.name);
          console.log("[post] received user.created for", content.user.id);
        }
        ch.ack(msg);
      } catch (e) {
        console.error("[post] consume error", e);
        ch.nack(msg, false, false);
      }
    });
    console.log("[post] connected to RabbitMQ and consuming");
  } catch (e) {
    console.error("[post] RabbitMQ connect failed (continuing):", e);
  }

  app.get("/health", (_, res) => res.json({ ok: true, service: "post" }));

  app.get("/posts", (_, res) => {
    const withOwner = posts.map((p) => ({
      ...p,
      ownerName: userNames.get(p.userId) || "(unknown)",
    }));
    res.json(withOwner);
  });

  app.post("/posts", (req, res) => {
    const { userId, title } = req.body || {};
    if (!userId || !title)
      return res.status(400).json({ message: "userId & title required" });
    const id = "p_" + Math.random().toString(36).slice(2, 8);
    posts.push({ id, userId, title });
    res.status(201).json({ id, userId, title });
  });

  app.listen(PORT, () => console.log(`[post] listening on ${PORT}`));
}

bootstrap().catch((e) => {
  console.error(e);
  process.exit(1);
});
