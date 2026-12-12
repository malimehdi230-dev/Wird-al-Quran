import express, { type Express } from "express";
import cors from "cors";
import { pinoHttp } from "pino-http";
import router from "./routes";
import companionRouter from "./routes/companion";
import { logger } from "./lib/logger";
import {
  buildCorsOptions,
  quranRateLimiter,
  safeErrorHandler,
  securityHeaders,
  squadWriteRateLimiter,
} from "./middlewares/security";

const app: Express = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(securityHeaders);
app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors(buildCorsOptions()));
app.use("/api/companion", companionRouter);
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));

app.use("/api/quran", quranRateLimiter);
app.use("/api/squads", squadWriteRateLimiter);
app.use("/api", router);

app.use(safeErrorHandler);

export default app;
