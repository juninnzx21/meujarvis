import { Router } from "express";
import { z } from "zod";
import { authMiddleware } from "../../middlewares/auth.js";
import { validate } from "../../middlewares/validate.js";
import { buildActivityReport, buildDailySummary, buildSystemReport, buildTaskReport, type ReportKind, sendReportToWhatsApp } from "../../services/reportService.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();
router.use(authMiddleware);

const reportKinds = new Set<ReportKind>(["daily-summary", "tasks", "system", "activity"]);
const sendSchema = z.object({
  phone: z.string().regex(/^\d{10,15}$/, "Numero deve conter apenas digitos, com DDI.").optional(),
  confirmed: z.literal(true)
});

router.get("/daily-summary", asyncHandler(async (req, res) => res.json(await buildDailySummary(req.user!.id))));
router.get("/tasks", asyncHandler(async (req, res) => res.json(await buildTaskReport(req.user!.id))));
router.get("/system", asyncHandler(async (req, res) => res.json(await buildSystemReport(req.user!.id))));
router.get("/activity", asyncHandler(async (req, res) => res.json(await buildActivityReport(req.user!.id))));
router.post("/:kind/whatsapp", validate(sendSchema), asyncHandler(async (req, res) => {
  const kind = String(req.params.kind) as ReportKind;
  if (!reportKinds.has(kind)) return res.status(404).json({ message: "Tipo de relatorio invalido." });
  const delivery = await sendReportToWhatsApp(req.user!.id, kind, req.body.phone);
  if (delivery.status === "destination_required") return res.status(400).json(delivery);
  res.json(delivery);
}));

export default router;
