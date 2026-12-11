import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Injectable,
  NestMiddleware,
} from "@nestjs/common";
import { randomUUID } from "crypto";
import type { NextFunction, Request, Response } from "express";

export class AppError extends HttpException {
  constructor(
    public readonly code: string,
    message: string,
    status: number,
    public readonly fields: Array<{ path: string; code: string; message: string }> = [],
  ) {
    super({ code, message, fields }, status);
  }
}

export function notFound(message = "The requested record was not found.") {
  return new AppError("not_found", message, HttpStatus.NOT_FOUND);
}

export function forbidden(message = "You do not have access to this action.") {
  return new AppError("forbidden", message, HttpStatus.FORBIDDEN);
}

export function unauthenticated(message = "Authentication is required.") {
  return new AppError("unauthenticated", message, HttpStatus.UNAUTHORIZED);
}

export function invalid(message: string, fields: Array<{ path: string; code: string; message: string }> = []) {
  return new AppError("validation_failed", message, HttpStatus.BAD_REQUEST, fields);
}

export function conflict(message: string) {
  return new AppError("conflict", message, HttpStatus.CONFLICT);
}

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request & { requestId?: string }, res: Response, next: NextFunction) {
    const requestId = (req.headers["x-request-id"] as string) || randomUUID();
    req.requestId = requestId;
    res.setHeader("x-request-id", requestId);
    next();
  }
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>();
    const requestId = request.requestId ?? randomUUID();

    if (exception instanceof AppError) {
      const body = exception.getResponse() as { code: string; message: string; fields?: unknown[] };
      response.status(exception.getStatus()).json({
        error: {
          code: body.code,
          message: body.message,
          requestId,
          fields: body.fields ?? [],
        },
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      const message = typeof payload === "string" ? payload : (payload as { message?: string | string[] }).message;
      response.status(status).json({
        error: {
          code: status === 401 ? "unauthenticated" : status === 403 ? "forbidden" : status === 404 ? "not_found" : "request_failed",
          message: Array.isArray(message) ? message.join(" ") : message ?? exception.message,
          requestId,
          fields: [],
        },
      });
      return;
    }

    console.error(exception);
    response.status(500).json({
      error: {
        code: "internal_error",
        message: "An unexpected error occurred.",
        requestId,
        fields: [],
      },
    });
  }
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "item";
}

export function pageParams(query: Record<string, unknown>) {
  const page = Math.max(1, Number(query.page ?? 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize ?? 20) || 20));
  return { page, pageSize, skip: (page - 1) * pageSize };
}
