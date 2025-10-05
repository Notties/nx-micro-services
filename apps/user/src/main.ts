import "dotenv/config";
import express from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import {
  createRabbit,
  assertExchange,
  publishJson,
} from "../../../libs/messaging/src/rabbit";

const PORT = process.env.PORT ? Number(process.env.PORT) : 3001;
const RABBIT_URL = process.env.RABBITMQ_URL || "amqp://rabbitmq:5672";
const EXCHANGE = process.env.USER_EXCHANGE || "user.events";

type User = { id: string; name: string; email: string };
const db = new Map<string, User>();

async function bootstrap() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(pinoHttp());

  let rabbit: Awaited<ReturnType<typeof createRabbit>> | null = null;
  try {
    rabbit = await createRabbit(RABBIT_URL);
    await assertExchange(rabbit.ch, EXCHANGE, "topic");
    console.log("[user] connected to RabbitMQ");
  } catch (e) {
    console.error("[user] RabbitMQ connect failed (continuing):", e);
  }

  app.get("/health", (_, res) => res.json({ ok: true, service: "user" }));
  app.get("/users", (_, res) => res.json(Array.from(db.values())));

  app.post("/users", async (req, res) => {
    const { name, email } = req.body || {};
    if (!name || !email)
      return res.status(400).json({ message: "name & email required" });
    const id = "u_" + Math.random().toString(36).slice(2, 8);
    const user: User = { id, name, email };
    db.set(id, user);
    try {
      if (rabbit)
        await publishJson(rabbit.ch, EXCHANGE, "user.created", { user });
    } catch (e) {
      req.log.error({ err: e }, "publish user.created failed");
    }
    res.status(201).json(user);
  });

  app.listen(PORT, () => console.log(`[user] listening on ${PORT}`));
}

bootstrap().catch((e) => {
  console.error(e);
  process.exit(1);
});
