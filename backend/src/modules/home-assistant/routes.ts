import { Router } from "express";
import { z } from "zod";
import { authMiddleware } from "../../middlewares/auth.js";
import { validate } from "../../middlewares/validate.js";
import { homeAssistantService } from "../../services/homeAssistantService.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();
router.use(authMiddleware);

router.get("/status", asyncHandler(async (req, res) => res.json(await homeAssistantService.status(req.user!.id))));
router.post("/test-connection", asyncHandler(async (req, res) => res.json(await homeAssistantService.testConnection(req.user!.id))));
router.get("/entities", asyncHandler(async (req, res) => res.json(await homeAssistantService.entities(req.user!.id))));
router.get("/devices", asyncHandler(async (req, res) => res.json(await homeAssistantService.listDevices(req.user!.id))));
router.get("/devices/discover", asyncHandler(async (req, res) => res.json(await homeAssistantService.discoverDevices(req.user!.id))));
router.post("/devices", validate(z.object({ entityId: z.string().regex(/^[a-z0-9_]+\.[a-z0-9_]+$/i), name: z.string().min(1).max(120).optional(), area: z.string().max(120).optional().nullable() })), asyncHandler(async (req, res) => {
  res.status(201).json(await homeAssistantService.claimDevice(req.user!.id, req.body));
}));
router.delete("/devices/:id", validate(z.object({ id: z.string().min(1) }), "params"), asyncHandler(async (req, res) => {
  res.json(await homeAssistantService.unclaimDevice(req.user!.id, String(req.params.id)));
}));
router.post("/call-service", validate(z.object({ domain: z.string(), service: z.string(), data: z.record(z.string(), z.unknown()).default({}), confirmed: z.boolean().optional() })), asyncHandler(async (req, res) => {
  res.json(await homeAssistantService.callService(req.body.domain, req.body.service, req.body.data, req.user!.id, req.body.confirmed));
}));
router.post("/light", validate(z.object({ entityId: z.string().min(3), action: z.enum(["turn_on", "turn_off"]) })), asyncHandler(async (req, res) => {
  res.json(await homeAssistantService.setLight(req.body.entityId, req.body.action, req.user!.id));
}));
router.post("/conversation", validate(z.object({ text: z.string().min(1) })), asyncHandler(async (req, res) => res.json(await homeAssistantService.conversation(req.body.text, req.user!.id))));

export default router;

