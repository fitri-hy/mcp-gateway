import { MCPRequest, MCPResponse } from "./types";
import Ajv from "ajv";

const ajv = new Ajv();

export function mcpToHttp(req: MCPRequest) {
  return {
    url: req.path,
    method: req.method,
    headers: req.headers,
    body: req.body ? JSON.stringify(req.body) : undefined
  };
}

export async function httpToMcp(res: Response | any): Promise<MCPResponse> {
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: res.status, headers: Object.fromEntries(res.headers.entries()), body };
}

export function validateMCPRequest(schema: object, req: MCPRequest): boolean {
  const validate = ajv.compile(schema);
  return validate(req) as boolean;
}
