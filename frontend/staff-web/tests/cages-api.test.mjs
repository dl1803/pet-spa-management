import assert from "node:assert/strict";
import { createServer } from "node:http";
import test, { after, before } from "node:test";
import { apiClient } from "../lib/api/client.ts";
import { listCages } from "../lib/api/endpoints/cages.ts";
import { ApiError } from "../lib/api/errors.ts";
import { cageKeys } from "../lib/queries/cages.ts";

const requests = [];
let nextResponse = { status: 200, body: {} };
let originalBaseURL;
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

const server = createServer((request, response) => {
  const chunks = [];
  request.on("data", (chunk) => chunks.push(chunk));
  request.on("end", () => {
    const url = new URL(request.url, "http://localhost");
    requests.push({
      method: request.method,
      pathname: url.pathname,
      query: Object.fromEntries(url.searchParams),
      body: Buffer.concat(chunks),
    });
    response.statusCode = nextResponse.status;
    response.setHeader("Content-Type", nextResponse.status >= 400 ? "application/problem+json" : "application/json");
    response.end(JSON.stringify(nextResponse.body));
  });
});

before(async () => {
  Object.defineProperty(globalThis, "window", { value: {}, configurable: true, writable: true });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  originalBaseURL = apiClient.defaults.baseURL;
  apiClient.defaults.baseURL = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(async () => {
  apiClient.defaults.baseURL = originalBaseURL;
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else delete globalThis.window;
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

function reply(status, body) {
  requests.length = 0;
  nextResponse = { status, body };
}

test("listCages gửi GET /cages với query page=1&pageSize=100 và trả đúng trang phản hồi", async () => {
  const page = { items: [], page: 1, pageSize: 100, total: 0 };
  reply(200, page);
  const result = await listCages({ page: 1, pageSize: 100 });
  assert.deepEqual(result, page);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, "GET");
  assert.equal(requests[0].pathname, "/api/v1/cages");
  assert.deepEqual(requests[0].query, { page: "1", pageSize: "100" });
  assert.equal(requests[0].body.length, 0);
});

test("listCages khi server trả 403 ném ApiError có status === 403", async () => {
  reply(403, { code: "FORBIDDEN", title: "Forbidden" });
  await assert.rejects(
    () => listCages({ page: 1, pageSize: 100 }),
    (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 403);
      return true;
    },
  );
});

test("cageKeys: all và list có đúng cấu trúc", () => {
  assert.deepEqual(cageKeys.all, ["cages"]);
  assert.deepEqual(cageKeys.list(), ["cages", "list", { page: 1, pageSize: 100 }]);
});
