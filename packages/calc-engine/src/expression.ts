export interface ExpressionContext {
  values: Record<string, unknown>;
  calculated: Record<string, unknown>;
  lookups?: Record<string, { rows: Array<Record<string, unknown>> }>;
  meta?: (field: string, key: string) => unknown;
}

type Token =
  | { type: "number"; value: number }
  | { type: "string"; value: string }
  | { type: "ident"; value: string }
  | { type: "op"; value: string }
  | { type: "punct"; value: string }
  | { type: "eof" };

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(input[i + 1] ?? ""))) {
      let raw = "";
      while (i < input.length && /[0-9.]/.test(input[i])) {
        raw += input[i];
        i += 1;
      }
      tokens.push({ type: "number", value: Number(raw) });
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      let raw = "";
      while (i < input.length && input[i] !== quote) {
        if (input[i] === "\\" && i + 1 < input.length) {
          raw += input[i + 1];
          i += 2;
        } else {
          raw += input[i];
          i += 1;
        }
      }
      i += 1;
      tokens.push({ type: "string", value: raw });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let raw = "";
      while (i < input.length && /[A-Za-z0-9_.[\]]/.test(input[i])) {
        raw += input[i];
        i += 1;
      }
      tokens.push({ type: "ident", value: raw });
      continue;
    }
    const two = input.slice(i, i + 2);
    if (["==", "!=", "<=", ">=", "&&", "||"].includes(two)) {
      tokens.push({ type: "op", value: two });
      i += 2;
      continue;
    }
    if ("+-*/%<>!".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i += 1;
      continue;
    }
    if ("(),.".includes(ch)) {
      tokens.push({ type: "punct", value: ch });
      i += 1;
      continue;
    }
    throw new Error(`Unexpected character "${ch}" in expression.`);
  }
  tokens.push({ type: "eof" });
  return tokens;
}

function readPath(source: unknown, path: string): unknown {
  if (!path) return source;
  const parts = path.replace(/\[(\d+)\]/g, ".$1").split(".").filter(Boolean);
  let current: unknown = source;
  for (const part of parts) {
    if (current == null) return undefined;
    if (Array.isArray(current) && /^\d+$/.test(part)) {
      current = current[Number(part)];
      continue;
    }
    if (typeof current === "object") {
      current = (current as Record<string, unknown>)[part];
      continue;
    }
    return undefined;
  }
  return current;
}

function asNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "string" && value.trim() !== "" && !Number.isNaN(Number(value))) return Number(value);
  if (value && typeof value === "object" && "value" in (value as Record<string, unknown>)) {
    return asNumber((value as Record<string, unknown>).value);
  }
  return 0;
}

function asString(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(asString).join(", ");
  return JSON.stringify(value);
}

function truthy(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") return value.length > 0 && value !== "false" && value !== "0";
  if (Array.isArray(value)) return value.length > 0;
  return value != null;
}

class Parser {
  private index = 0;
  constructor(private tokens: Token[], private context: ExpressionContext) {}

  parse(): unknown {
    const value = this.parseOr();
    if (this.peek().type !== "eof") throw new Error("Unexpected token in expression.");
    return value;
  }

  private peek(): Token {
    return this.tokens[this.index] ?? { type: "eof" };
  }

  private take(): Token {
    const token = this.peek();
    this.index += 1;
    return token;
  }

  private matchOp(value: string): boolean {
    const token = this.peek();
    if (token.type === "op" && token.value === value) {
      this.index += 1;
      return true;
    }
    return false;
  }

  private matchPunct(value: string): boolean {
    const token = this.peek();
    if (token.type === "punct" && token.value === value) {
      this.index += 1;
      return true;
    }
    return false;
  }

  private parseOr(): unknown {
    let left = this.parseAnd();
    while (this.matchOp("||")) {
      const right = this.parseAnd();
      left = truthy(left) || truthy(right);
    }
    return left;
  }

  private parseAnd(): unknown {
    let left = this.parseCompare();
    while (this.matchOp("&&")) {
      const right = this.parseCompare();
      left = truthy(left) && truthy(right);
    }
    return left;
  }

  private parseCompare(): unknown {
    let left = this.parseAdd();
    const token = this.peek();
    if (token.type === "op" && ["==", "!=", "<", "<=", ">", ">="].includes(token.value)) {
      this.take();
      const right = this.parseAdd();
      switch (token.value) {
        case "==":
          return asString(left) === asString(right) || left === right;
        case "!=":
          return !(asString(left) === asString(right) || left === right);
        case "<":
          return asNumber(left) < asNumber(right);
        case "<=":
          return asNumber(left) <= asNumber(right);
        case ">":
          return asNumber(left) > asNumber(right);
        case ">=":
          return asNumber(left) >= asNumber(right);
      }
    }
    return left;
  }

  private parseAdd(): unknown {
    let left = this.parseMul();
    while (true) {
      if (this.matchOp("+")) {
        const right = this.parseMul();
        left = typeof left === "string" || typeof right === "string" ? asString(left) + asString(right) : asNumber(left) + asNumber(right);
      } else if (this.matchOp("-")) {
        left = asNumber(left) - asNumber(this.parseMul());
      } else {
        break;
      }
    }
    return left;
  }

  private parseMul(): unknown {
    let left = this.parseUnary();
    while (true) {
      if (this.matchOp("*")) left = asNumber(left) * asNumber(this.parseUnary());
      else if (this.matchOp("/")) {
        const right = asNumber(this.parseUnary());
        if (right === 0) throw new Error("Division by zero.");
        left = asNumber(left) / right;
      } else if (this.matchOp("%")) left = asNumber(left) % asNumber(this.parseUnary());
      else break;
    }
    return left;
  }

  private parseUnary(): unknown {
    if (this.matchOp("!")) return !truthy(this.parseUnary());
    if (this.matchOp("-")) return -asNumber(this.parseUnary());
    return this.parsePrimary();
  }

  private parsePrimary(): unknown {
    const token = this.peek();
    if (token.type === "number" || token.type === "string") {
      this.take();
      return token.value;
    }
    if (this.matchPunct("(")) {
      const value = this.parseOr();
      if (!this.matchPunct(")")) throw new Error("Expected closing parenthesis.");
      return value;
    }
    if (token.type === "ident") {
      this.take();
      if (token.value === "true") return true;
      if (token.value === "false") return false;
      if (token.value === "null") return null;
      if (this.matchPunct("(")) {
        const args: unknown[] = [];
        if (!this.matchPunct(")")) {
          args.push(this.parseOr());
          while (this.matchPunct(",")) args.push(this.parseOr());
          if (!this.matchPunct(")")) throw new Error("Expected closing parenthesis.");
        }
        return this.call(token.value, args);
      }
      return this.resolve(token.value);
    }
    throw new Error("Expected a value in expression.");
  }

  private resolve(path: string): unknown {
    if (Object.prototype.hasOwnProperty.call(this.context.calculated, path)) {
      return this.context.calculated[path];
    }
    const calculated = readPath(this.context.calculated, path);
    if (calculated !== undefined && path.includes(".")) return calculated;
    const direct = readPath(this.context.values, path);
    if (direct !== undefined) return direct;
    return readPath({ ...this.context.values, ...this.context.calculated }, path);
  }

  private call(name: string, args: unknown[]): unknown {
    switch (name) {
      case "if":
        return truthy(args[0]) ? args[1] : args[2];
      case "concat":
        return args.map(asString).join("");
      case "string":
        return asString(args[0]);
      case "number":
        return asNumber(args[0]);
      case "round": {
        const digits = args[1] == null ? 0 : asNumber(args[1]);
        const factor = 10 ** digits;
        return Math.round(asNumber(args[0]) * factor) / factor;
      }
      case "lookup": {
        const table = this.context.lookups?.[asString(args[0])];
        if (!table) throw new Error(`Lookup table ${asString(args[0])} was not found.`);
        const key = asString(args[1]);
        const column = args[2] == null ? "value" : asString(args[2]);
        const row = table.rows.find((item) => asString(item.key) === key || asString(item.code) === key);
        if (!row) throw new Error(`Lookup ${asString(args[0])} has no row for ${key}.`);
        return row[column];
      }
      case "sum": {
        const list = Array.isArray(args[0]) ? args[0] : [];
        const path = args[1] == null ? "" : asString(args[1]);
        return list.reduce((total, item) => total + asNumber(path ? readPath(item, path) : item), 0);
      }
      case "count":
        return Array.isArray(args[0]) ? args[0].length : 0;
      case "join": {
        const list = Array.isArray(args[0]) ? args[0] : [];
        const separator = args[1] == null ? ", " : asString(args[1]);
        return list.map(asString).join(separator);
      }
      case "min":
        return Math.min(...(Array.isArray(args[0]) ? args[0] : args).map(asNumber));
      case "max":
        return Math.max(...(Array.isArray(args[0]) ? args[0] : args).map(asNumber));
      case "coalesce":
        return args.find((item) => item != null && item !== "") ?? null;
      case "lower":
        return asString(args[0]).toLowerCase();
      case "upper":
        return asString(args[0]).toUpperCase();
      case "pad":
        return asString(args[0]).padStart(asNumber(args[1] ?? 0), asString(args[2] ?? "0"));
      case "includes":
        return Array.isArray(args[0]) ? args[0].map(asString).includes(asString(args[1])) : asString(args[0]).includes(asString(args[1]));
      case "len":
        return Array.isArray(args[0]) || typeof args[0] === "string" ? (args[0] as { length: number }).length : 0;
      case "meta":
        return this.context.meta?.(asString(args[0]), asString(args[1]));
      case "empty":
        return args[0] == null || args[0] === "" || (Array.isArray(args[0]) && args[0].length === 0);
      default:
        throw new Error(`Unknown function ${name}.`);
    }
  }
}

export function evaluateExpression(expression: string, context: ExpressionContext): unknown {
  if (!expression || !expression.trim()) return true;
  return new Parser(tokenize(expression), context).parse();
}

export function isTruthy(value: unknown): boolean {
  return truthy(value);
}

export function toDisplayString(value: unknown): string {
  return asString(value);
}

export function identifiersIn(expression: string): string[] {
  try {
    return tokenize(expression)
      .filter((token): token is { type: "ident"; value: string } => token.type === "ident")
      .map((token) => token.value)
      .filter((value) => !["true", "false", "null", "if", "concat", "string", "number", "round", "lookup", "sum", "count", "join", "min", "max", "coalesce", "lower", "upper", "pad", "includes", "len", "meta", "empty"].includes(value));
  } catch {
    return [];
  }
}
