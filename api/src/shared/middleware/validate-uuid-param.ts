import type { RequestHandler } from "express";
import { z } from "zod";

const uuidSchema = z.uuid();

export function validateUuidParam(resource: string): RequestHandler {
  return (req, res, next) => {
    const result = uuidSchema.safeParse(req.params.id);

    if (!result.success) {
      return res.status(400).json({ message: `Invalid ${resource} ID` });
    }

    return next();
  };
}
