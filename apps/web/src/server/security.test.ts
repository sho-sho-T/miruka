import { describe, expect, test } from "vitest";

import { isSameOriginRequest, withSecurityHeaders } from "./security";

const url = "https://miruka.example.com/_serverFn/abc";

describe("isSameOriginRequest", () => {
  test("GET は常に許可", () => {
    expect(
      isSameOriginRequest(new Request(url, { headers: { origin: "https://evil.example" } })),
    ).toBe(true);
  });

  test("同じオリジンからの POST は許可", () => {
    const request = new Request(url, {
      method: "POST",
      headers: { origin: "https://miruka.example.com" },
    });
    expect(isSameOriginRequest(request)).toBe(true);
  });

  test("別オリジンからの POST は拒否（CSRF）", () => {
    const request = new Request(url, {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(isSameOriginRequest(request)).toBe(false);
  });

  test("Origin が無くクロスサイトの POST は拒否", () => {
    const request = new Request(url, {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });
    expect(isSameOriginRequest(request)).toBe(false);
  });
});

test("withSecurityHeaders は no-store と基本的なセキュリティヘッダを付ける", () => {
  const response = withSecurityHeaders(new Response("ok"));
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  expect(response.headers.get("X-Frame-Options")).toBe("DENY");
});
