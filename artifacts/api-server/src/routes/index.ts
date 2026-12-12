import { Router, type IRouter } from "express";
import healthRouter from "./health";
import quranRouter from "./quran";
import squadsRouter from "./squads";
import regionRouter from "./region";
import remindersRouter from "./reminders";

const router: IRouter = Router();

router.use(healthRouter);
router.use(quranRouter);
router.use(squadsRouter);
router.use(regionRouter);
router.use(remindersRouter);

export default router;
