import type { NextFunction, Request, Response } from "express";
import type { ZodSchema } from "zod";

export const validate =
  (schema: ZodSchema, source: "body" | "query" | "params" = "body") =>
  (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const firstMessage = result.error.issues[0]?.message;
      return res.status(400).json({ message: firstMessage && firstMessage !== "Invalid input" ? firstMessage : "Dados invalidos", issues: result.error.flatten() });
    }
    req[source] = result.data;
    return next();
  };
